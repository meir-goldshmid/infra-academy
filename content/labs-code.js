/* Hands-on labs: Python and Go for the SRE who works next to backend engineers.
   Engine: js/labs-code.js (a behavior model of the interpreters, package managers, test runners and servers).
   Format: CONTENT_SCHEMA.md ("Labs"). Every lab's solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const X = () => I.labEngine;                       // the engine (loaded after this file)
  const code = (P, rel) => P.code(rel) || "";       // a source file without comments
  const H = (en, he) => ({ en, he });

  // ======================================================================
  // 1. Python environment isolation
  // ======================================================================
  const WORKER = `import os

import httpx
from pydantic import BaseModel

API = os.environ.get("ORDERS_API", "http://orders.internal:8000")


class Order(BaseModel):
    id: int
    total_cents: int
    status: str


def main() -> None:
    with httpx.Client(base_url=API, timeout=5.0) as client:
        resp = client.get("/orders", params={"status": "paid", "since": "1h"})
        resp.raise_for_status()
        orders = [Order.model_validate(o) for o in resp.json()]
    total = sum(o.total_cents for o in orders) / 100
    print(f"processed {len(orders)} paid orders, total {total:.2f} EUR")


if __name__ == "__main__":
    main()
`;
  const CRON_BAD = "# m h  dom mon dow   command\n* * * * * cd /home/dev/shop-worker && python3 worker.py >> /home/dev/shop-worker/cron.log 2>&1\n";
  const CRON_LOG = Array.from({ length: 3 }, () => `Traceback (most recent call last):\n  File "/home/dev/shop-worker/worker.py", line 3, in <module>\n    import httpx\nModuleNotFoundError: No module named 'httpx'\n`).join("");
  const DOCKER_OLD = "FROM python:3.13-slim\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD [\"python\", \"worker.py\"]\n";
  const DOCKER_NEW = "FROM python:3.13-slim\nRUN pip install --no-cache-dir uv==0.8.17\nWORKDIR /app\nENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy\nCOPY pyproject.toml uv.lock ./\nRUN uv sync --locked --no-dev --no-install-project\nCOPY . .\nCMD [\"/app/.venv/bin/python\", \"worker.py\"]\n";
  const W1 = "/home/dev/shop-worker";

  I.labs.push({
    id: "py-env-isolation-lab", topic: "python", level: 2, icon: "🐍", minutes: 30,
    title: H("\"It works on my machine\": Python environment isolation, from venv to uv.lock to Docker", "\"אצלי זה עובד\": בידוד סביבות Python, מ-venv דרך uv.lock ועד Docker"),
    brief: H(
      "The backend team handed you <code>shop-worker</code>, a small Python job that sums the paid orders every minute. \"It works on my laptop\", says the developer. On the shared batch box it has failed all night, and cron's log is full of tracebacks. Your mission: make it run here, make cron run it, pin its dependencies so it can't drift, and ship it in a Docker image that installs exactly the same versions. You are on the box as <code>dev</code>, in <code>~/shop-worker</code>.",
      "צוות ה-backend העביר לך את <code>shop-worker</code>, job קטן ב-Python שסוכם את ההזמנות ששולמו כל דקה. \"אצלי בלפטופ זה עובד\", אומר המפתח. על שרת ה-batch המשותף הוא נכשל כל הלילה, והלוג של cron מלא ב-tracebacks. המשימה שלך: לגרום לו לרוץ כאן, לגרום ל-cron להריץ אותו, לנעול את התלויות שלו כדי שלא יזוזו, ולארוז אותו ב-image של Docker שמתקין בדיוק את אותן גרסאות. אתה על השרת בתור <code>dev</code>, בתיקייה <code>~/shop-worker</code>."),
    lessons: ["py-env-isolation", "py-packaging-envs", "python-infra-toolbox"],
    commands: ["python3 worker.py", "python3 -m venv .venv", "source .venv/bin/activate", "deactivate", "which -a python3", "python -m pip install -r requirements.txt", "pip list / pip freeze", "crontab -l / crontab -e", "cat cron.log", "uv init --bare", "uv add -r requirements.txt", "uv sync --locked", "uv run worker.py", "nano Dockerfile / nano .dockerignore", "docker build -t shop-worker ."],
    view: [],
    editable: ["/var/spool/cron/crontabs/dev"],
    stepSec: 3,
    setup(W, E) {
      E.code.project(W, W1, {
        lang: "python",
        files: { "worker.py": WORKER, "requirements.txt": "httpx\npydantic\n", "Dockerfile": DOCKER_OLD, "README.md": "# shop-worker\n\nSums the paid orders of the last hour. Runs every minute from cron on the batch box.\n\n    pip install -r requirements.txt\n    python worker.py\n", "cron.log": CRON_LOG },
        scripts: { "worker.py": (P, run) => ({ out: `${X().iso(run.W)} processed 42 paid orders, total 1284.50 EUR` }) }
      });
      E.host(W).cwd = W1;
      E.write(W, "/var/spool/cron/crontabs/dev", CRON_BAD); W.code.cronOn = true;
      E.addImage(W, "python", "3.13-slim", { size: 125 });
    },
    tasks: [
      { id: "run-sys", t: H("Run the job the way the README says: <code>python3 worker.py</code>. What breaks?", "הרץ את ה-job כמו שה-README אומר: <code>python3 worker.py</code>. מה נשבר?"),
        why: H("<code>ModuleNotFoundError: No module named 'httpx'</code>. <code>python3</code> here is <code>/usr/bin/python3</code>, the interpreter Debian ships for its own tools, and its <code>site-packages</code> has no httpx. On the developer's laptop httpx is installed somewhere their <code>python</code> sees. Same code, different interpreter, different packages: that is the whole \"works on my machine\" bug.", "<code>ModuleNotFoundError: No module named 'httpx'</code>. <code>python3</code> כאן הוא <code>/usr/bin/python3</code>, ה-interpreter ש-Debian מביא לכלים של עצמו, וב-<code>site-packages</code> שלו אין httpx. בלפטופ של המפתח httpx מותקן איפשהו שה-<code>python</code> שלו רואה. אותו קוד, interpreter אחר, packages אחרים: זה כל הבאג של \"אצלי זה עובד\"."),
        hints: [H("Run it exactly as written in the task.", "הרץ אותו בדיוק כמו שכתוב במשימה."), H("<code>python3 worker.py</code>", "<code>python3 worker.py</code>")],
        check: (Q) => Q.code.some("py", x => !x.ok && !x.cron && x.mod === "httpx" && x.env === "/usr") },
      { id: "pep668", t: H("The obvious fix: install the requirements with <code>pip install -r requirements.txt</code>. Read the error carefully. (Try <code>sudo</code> too if you like: it won't help.)", "התיקון המתבקש: התקן את התלויות עם <code>pip install -r requirements.txt</code>. קרא את השגיאה בעיון. (אפשר לנסות גם עם <code>sudo</code>: זה לא יעזור.)"),
        why: H("<b>PEP 668</b>: the distro marks its Python as <i>externally managed</i>, so pip refuses to write into it. Packages there belong to apt; a pip upgrade of, say, <code>urllib3</code> could break apt-managed tools. <code>sudo</code> doesn't change that, and <code>--break-system-packages</code> is a loaded gun. The message tells you the right answer: a virtual environment.", "<b>PEP 668</b>: ההפצה מסמנת את ה-Python שלה כ-<i>externally managed</i>, ולכן pip מסרב לכתוב לתוכו. ה-packages שם שייכים ל-apt; שדרוג של <code>urllib3</code> דרך pip יכול לשבור כלים ש-apt מנהל. <code>sudo</code> לא משנה את זה, ו-<code>--break-system-packages</code> זה אקדח טעון. ההודעה עצמה אומרת לך מה התשובה: virtual environment."),
        hints: [H("Just run the install as the README says and read every line of the output.", "פשוט הרץ את ההתקנה כמו שה-README אומר וקרא כל שורה בפלט."), H("<code>pip install -r requirements.txt</code>", "<code>pip install -r requirements.txt</code>")],
        check: (Q) => Q.code.some("pep668") },
      { id: "venv", t: H("Create a virtual environment in <code>.venv</code> and activate it. Then ask the shell which <code>python</code> it will run now: <code>which python</code> (and <code>which -a python3</code> to see every match on PATH).", "צור virtual environment בתיקייה <code>.venv</code> והפעל אותו. אחר כך שאל את ה-shell איזה <code>python</code> הוא יריץ עכשיו: <code>which python</code> (ו-<code>which -a python3</code> כדי לראות כל התאמה ב-PATH)."),
        why: H("The prompt now starts with <code>(.venv)</code>, and <code>which python</code> answers <code>/home/dev/shop-worker/.venv/bin/python</code>. Activation did nothing magic: it put <code>.venv/bin</code> first in <code>PATH</code>. <code>which -a python3</code> shows both: the venv's first, the system's second. A venv is a folder with a symlink to the same interpreter plus its own, empty <code>site-packages</code>.", "ה-prompt מתחיל עכשיו ב-<code>(.venv)</code>, ו-<code>which python</code> עונה <code>/home/dev/shop-worker/.venv/bin/python</code>. ההפעלה לא עשתה שום קסם: היא שמה את <code>.venv/bin</code> ראשון ב-<code>PATH</code>. <code>which -a python3</code> מראה את שניהם: של ה-venv ראשון, של המערכת שני. venv זו תיקייה עם symlink לאותו interpreter ועם <code>site-packages</code> משלה, ריקה."),
        hints: [H("The venv module ships with Python: <code>python3 -m venv &lt;dir&gt;</code>. Activation is <code>source &lt;dir&gt;/bin/activate</code>.", "המודול venv מגיע עם Python: <code>python3 -m venv &lt;dir&gt;</code>. ההפעלה היא <code>source &lt;dir&gt;/bin/activate</code>."), H("<code>python3 -m venv .venv</code>, then <code>source .venv/bin/activate</code>, then <code>which python</code>", "<code>python3 -m venv .venv</code>, אחר כך <code>source .venv/bin/activate</code>, ואז <code>which python</code>")],
        check: (Q) => !!Q.code.venv(W1 + "/.venv") && Q.code.active() === W1 + "/.venv" && Q.W.hist.some((h, i) => /\bwhich\s+(-a\s+)?python/.test(h.cmd) && i > Q.W.hist.findIndex(x => /bin\/activate/.test(x.cmd))) },
      { id: "install", t: H("Install the requirements <b>into the venv</b> with <code>python -m pip</code> (not a bare <code>pip</code>), check them with <code>pip list</code>, and run the worker again.", "התקן את התלויות <b>לתוך ה-venv</b> עם <code>python -m pip</code> (לא <code>pip</code> לבד), בדוק אותן עם <code>pip list</code>, והרץ את ה-worker שוב."),
        why: H("pip installed into <code>.venv/lib/python3.13/site-packages</code>, where no apt package lives, so PEP 668 didn't object. <code>python -m pip</code> means \"the pip of <b>this</b> python\": you can't install into one interpreter and run another. The worker now prints its summary. On this box only, and only in this shell.", "pip התקין לתוך <code>.venv/lib/python3.13/site-packages</code>, שם אין אף package של apt, ולכן PEP 668 לא התנגד. <code>python -m pip</code> אומר \"ה-pip של ה-python <b>הזה</b>\": אי אפשר להתקין ל-interpreter אחד ולהריץ אחר. ה-worker מדפיס עכשיו את הסיכום. רק על השרת הזה, ורק ב-shell הזה."),
        hints: [H("The venv is active, so <code>python</code> is the venv's. Ask that python to run its pip module.", "ה-venv פעיל, אז <code>python</code> הוא של ה-venv. בקש מה-python הזה להריץ את המודול pip שלו."), H("<code>python -m pip install -r requirements.txt</code>, <code>pip list</code>, <code>python worker.py</code>", "<code>python -m pip install -r requirements.txt</code>, <code>pip list</code>, <code>python worker.py</code>")],
        check: (Q) => { const v = Q.code.venv(W1 + "/.venv"); return v && v.pkgs.httpx && v.pkgs.pydantic && Q.ran(/python3? -m pip install/) && Q.code.some("py", x => x.ok && !x.cron && x.env === W1 + "/.venv"); } },
      { id: "cronlog", t: H("Wait for cron's next run (<code>sleep 60</code>) and read <code>cron.log</code> (<code>tail cron.log</code>). Then look at the job itself with <code>crontab -l</code>. Why does it still fail, even though it works in your shell?", "חכה להרצה הבאה של cron (<code>sleep 60</code>) וקרא את <code>cron.log</code> (<code>tail cron.log</code>). אחר כך תסתכל על ה-job עצמו עם <code>crontab -l</code>. למה הוא עדיין נכשל, למרות שב-shell שלך זה עובד?"),
        why: H("cron doesn't run your shell. It runs the line with <code>/bin/sh</code> and <code>PATH=/usr/bin:/bin</code>: no <code>.bashrc</code>, no activated venv. So <code>python3</code> in the crontab is still <code>/usr/bin/python3</code>, without httpx. Same story for systemd units, sudo, Kubernetes CronJobs with a different image, and CI runners.", "cron לא מריץ את ה-shell שלך. הוא מריץ את השורה עם <code>/bin/sh</code> ועם <code>PATH=/usr/bin:/bin</code>: בלי <code>.bashrc</code>, בלי venv פעיל. לכן <code>python3</code> ב-crontab הוא עדיין <code>/usr/bin/python3</code>, בלי httpx. אותו סיפור ב-units של systemd, ב-sudo, ב-CronJob של Kubernetes עם image אחר וב-runners של CI."),
        hints: [H("Let a minute of simulated time pass, then read the end of the log file.", "תן לדקה של זמן מדומה לעבור, ואז קרא את סוף קובץ הלוג."), H("<code>sleep 60</code>, <code>tail cron.log</code>, <code>crontab -l</code>", "<code>sleep 60</code>, <code>tail cron.log</code>, <code>crontab -l</code>")],
        check: (Q) => Q.code.some("cron", x => !x.ok) && Q.ran(/(cat|tail|less|head).*cron\.log/) && Q.ran(/^crontab -l/) },
      { id: "cronfix", t: H("Fix the crontab (<code>crontab -e</code>, edit, Save) so cron runs the worker with the venv's interpreter, by <b>path</b>. Wait for the next run and check the log shows the summary line.", "תקן את ה-crontab (<code>crontab -e</code>, ערוך, Save) כך ש-cron יריץ את ה-worker עם ה-interpreter של ה-venv, לפי <b>נתיב</b>. חכה להרצה הבאה ובדוק שבלוג מופיעה שורת הסיכום."),
        why: H("<code>/home/dev/shop-worker/.venv/bin/python</code> is enough: running a venv's python by path uses that venv's <code>site-packages</code>, no activation needed. That is the rule for every non-interactive runner: crontabs, systemd <code>ExecStart=</code>, Dockerfile <code>CMD</code>. Absolute path to the interpreter, never \"activate first\".", "<code>/home/dev/shop-worker/.venv/bin/python</code> מספיק: הרצה של ה-python של venv לפי נתיב משתמשת ב-<code>site-packages</code> של אותו venv, בלי הפעלה. זה הכלל לכל מריץ לא אינטראקטיבי: crontab, <code>ExecStart=</code> של systemd, <code>CMD</code> ב-Dockerfile. נתיב מלא ל-interpreter, אף פעם לא \"קודם תעשה activate\"."),
        hints: [H("Replace <code>python3</code> in the crontab line with the full path of the venv's python.", "החלף את <code>python3</code> בשורת ה-crontab בנתיב המלא של ה-python של ה-venv."), H("The line should read: <code>* * * * * cd /home/dev/shop-worker && /home/dev/shop-worker/.venv/bin/python worker.py >> /home/dev/shop-worker/cron.log 2>&1</code>. Then <code>sleep 60</code> and <code>tail -n 3 cron.log</code>.", "השורה צריכה להיות: <code>* * * * * cd /home/dev/shop-worker && /home/dev/shop-worker/.venv/bin/python worker.py >> /home/dev/shop-worker/cron.log 2>&1</code>. אחר כך <code>sleep 60</code> ו-<code>tail -n 3 cron.log</code>.")],
        check: (Q) => { const l = Q.code.last("cron"); return !!l && l.ok && Q.code.some("cron", x => !x.ok); } },
      { id: "why-m", t: H("Decide: why do senior engineers type <code>python -m pip install</code> instead of <code>pip install</code>?", "החלט: למה מהנדסים ותיקים מקלידים <code>python -m pip install</code> ולא <code>pip install</code>?"),
        ask: {
          q: H("What does <code>python -m pip</code> guarantee?", "מה <code>python -m pip</code> מבטיח?"),
          options: [
            H("It is faster, because it skips the pip launcher script", "הוא מהיר יותר, כי הוא מדלג על סקריפט ההפעלה של pip"),
            H("pip installs into the exact interpreter you will run: <code>pip</code> and <code>python</code> on PATH can belong to different Pythons (another venv, <code>~/.local</code>, a pyenv shim, sudo's secure_path)", "pip מתקין בדיוק ל-interpreter שתריץ: <code>pip</code> ו-<code>python</code> ב-PATH יכולים להיות שייכים ל-Pythons שונים (venv אחר, <code>~/.local</code>, shim של pyenv, ה-secure_path של sudo)"),
            H("It bypasses PEP 668", "הוא עוקף את PEP 668")
          ], answer: 1,
          why: [H("Speed is not the point; the launcher costs milliseconds.", "מהירות זה לא העניין; סקריפט ההפעלה עולה מילישניות."), null, H("No: <code>/usr/bin/python3 -m pip install</code> hits the same externally-managed error.", "לא: <code>/usr/bin/python3 -m pip install</code> נתקל באותה שגיאת externally-managed.")],
          explain: H("Right. PATH lookups are independent: the first <code>pip</code> found and the first <code>python</code> found can come from different directories. <code>python -m pip</code> ties them together. Same idea: <code>python -m pytest</code>, <code>python -m venv</code>.", "נכון. חיפוש ב-PATH נעשה לכל פקודה בנפרד: ה-<code>pip</code> הראשון וה-<code>python</code> הראשון יכולים להגיע מתיקיות שונות. <code>python -m pip</code> קושר ביניהם. אותו רעיון: <code>python -m pytest</code>, <code>python -m venv</code>.")
        },
        hints: [H("Think about two different PATH lookups, one per command.", "חשוב על שני חיפושים נפרדים ב-PATH, אחד לכל פקודה.")] },
      { id: "lock", t: H("<code>requirements.txt</code> says <code>httpx</code> and <code>pydantic</code> with no versions: next month a new release lands on the box and nobody knows. Move the project to <b>uv</b> with a lockfile: <code>uv init --bare</code>, then <code>uv add -r requirements.txt</code>. Look at <code>pyproject.toml</code> and <code>uv.lock</code>.", "ב-<code>requirements.txt</code> כתוב <code>httpx</code> ו-<code>pydantic</code> בלי גרסאות: בחודש הבא גרסה חדשה נוחתת על השרת ואף אחד לא יודע. העבר את הפרויקט ל-<b>uv</b> עם lockfile: <code>uv init --bare</code>, ואז <code>uv add -r requirements.txt</code>. תסתכל על <code>pyproject.toml</code> ועל <code>uv.lock</code>."),
        why: H("Two files, two jobs. <code>pyproject.toml</code> holds the <b>ranges</b> you accept (<code>httpx&gt;=0.28.1</code>). <code>uv.lock</code> holds the <b>resolution</b>: every package, transitive ones too (anyio, certifi, pydantic-core...), with an exact version and a sha256 for each wheel. Anyone who syncs from the lock gets byte-identical packages, on any machine.", "שני קבצים, שני תפקידים. <code>pyproject.toml</code> מחזיק את <b>הטווחים</b> שאתה מקבל (<code>httpx&gt;=0.28.1</code>). <code>uv.lock</code> מחזיק את <b>הפתרון</b>: כל package, כולל העקיפים (anyio, certifi, pydantic-core...), עם גרסה מדויקת ו-sha256 לכל wheel. כל מי שמסנכרן מה-lock מקבל packages זהים עד הבייט, על כל מכונה."),
        hints: [H("First create a minimal <code>pyproject.toml</code>, then import the requirements file into it.", "קודם צור <code>pyproject.toml</code> מינימלי, ואז ייבא לתוכו את קובץ ה-requirements."), H("<code>uv init --bare</code>, <code>uv add -r requirements.txt</code>, <code>cat pyproject.toml</code>, <code>head -20 uv.lock</code>", "<code>uv init --bare</code>, <code>uv add -r requirements.txt</code>, <code>cat pyproject.toml</code>, <code>head -20 uv.lock</code>")],
        check: (Q) => { const l = Q.code.lock(W1), p = Q.code.pyproject(W1); return l.ok && l.pkgs.httpx && l.pkgs.pydantic && p.deps.some(d => /^httpx/.test(d)) && p.deps.some(d => /^pydantic/.test(d)); } },
      { id: "uvrun", t: H("Prove the lock is honest: <code>uv sync --locked</code> (fails if the lock is out of date), then run the worker with <code>uv run worker.py</code>. Notice you don't need to activate anything.", "הוכח שה-lock אמין: <code>uv sync --locked</code> (נכשל אם ה-lock לא מעודכן), ואז הרץ את ה-worker עם <code>uv run worker.py</code>. שים לב שלא צריך להפעיל שום דבר."),
        why: H("<code>--locked</code> is the CI flag: \"install exactly the lock, and fail if pyproject.toml changed without re-locking\". <code>uv run</code> syncs <code>.venv</code> to the lock and runs the command with <code>.venv/bin</code> first in PATH, whatever shell you are in. This is how the backend team should run tests too: <code>uv run pytest</code>.", "<code>--locked</code> זה הדגל של CI: \"התקן בדיוק את ה-lock, ותיכשל אם pyproject.toml השתנה בלי lock מחדש\". <code>uv run</code> מסנכרן את <code>.venv</code> ל-lock ומריץ את הפקודה עם <code>.venv/bin</code> ראשון ב-PATH, לא משנה באיזה shell אתה. ככה גם צוות ה-backend צריך להריץ בדיקות: <code>uv run pytest</code>."),
        hints: [H("Two uv commands: one that checks and syncs, one that runs.", "שתי פקודות uv: אחת שבודקת ומסנכרנת, אחת שמריצה."), H("<code>uv sync --locked</code>, then <code>uv run worker.py</code>", "<code>uv sync --locked</code>, ואז <code>uv run worker.py</code>")],
        check: (Q) => Q.code.some("uvsync", x => x.locked) && Q.code.some("uvrunres", x => x.ok && /worker\.py/.test(x.cmd)) },
      { id: "docker", t: H("Last step: the image. The <code>Dockerfile</code> still runs an unpinned <code>pip install</code>. Rewrite it to copy <code>pyproject.toml</code> and <code>uv.lock</code> first, run <code>uv sync --locked --no-dev</code>, then copy the code, and start <code>/app/.venv/bin/python worker.py</code>. Add a <code>.dockerignore</code> that keeps your local <code>.venv</code> out. Build it as <code>shop-worker</code>.", "צעד אחרון: ה-image. ה-<code>Dockerfile</code> עדיין מריץ <code>pip install</code> בלי גרסאות. כתוב אותו מחדש כך שיעתיק קודם את <code>pyproject.toml</code> ואת <code>uv.lock</code>, יריץ <code>uv sync --locked --no-dev</code>, אחר כך יעתיק את הקוד, ויפעיל <code>/app/.venv/bin/python worker.py</code>. הוסף <code>.dockerignore</code> שמשאיר את ה-<code>.venv</code> המקומי שלך בחוץ. בנה אותו בשם <code>shop-worker</code>."),
        why: H("Now the image installs exactly what the lock says, and the dependency layer is cached until <code>uv.lock</code> changes: editing <code>worker.py</code> rebuilds only the last <code>COPY</code>. <code>.dockerignore</code> matters: without it <code>COPY . .</code> would ship your laptop's <code>.venv</code> (built for another OS, maybe another Python) right over the one uv built inside the image. (Many teams copy the uv binary from its official image instead of pip-installing it: <code>COPY --from=ghcr.io/astral-sh/uv:0.8.17 /uv /uvx /bin/</code>. Same result, one layer less.)", "עכשיו ה-image מתקין בדיוק את מה שכתוב ב-lock, ושכבת התלויות נשמרת ב-cache עד ש-<code>uv.lock</code> משתנה: עריכה של <code>worker.py</code> בונה מחדש רק את ה-<code>COPY</code> האחרון. <code>.dockerignore</code> חשוב: בלעדיו <code>COPY . .</code> היה שולח את ה-<code>.venv</code> של הלפטופ (שנבנה למערכת אחרת, אולי ל-Python אחר) ישר מעל זה ש-uv בנה בתוך ה-image. (הרבה צוותים מעתיקים את הבינארי של uv מה-image הרשמי שלו במקום להתקין אותו עם pip: <code>COPY --from=ghcr.io/astral-sh/uv:0.8.17 /uv /uvx /bin/</code>. אותה תוצאה, שכבה אחת פחות.)"),
        hints: [H("Order matters for the cache: dependency files, <code>RUN uv sync</code>, then <code>COPY . .</code>. Install a pinned uv first: <code>RUN pip install --no-cache-dir uv==0.8.17</code> (the official image is not externally managed, so pip is fine there).", "הסדר חשוב ל-cache: קבצי התלויות, <code>RUN uv sync</code>, ורק אז <code>COPY . .</code>. קודם מתקינים uv בגרסה נעולה: <code>RUN pip install --no-cache-dir uv==0.8.17</code> (ה-image הרשמי לא מסומן externally managed, אז שם pip בסדר)."),
          H("Dockerfile:<pre>FROM python:3.13-slim\nRUN pip install --no-cache-dir uv==0.8.17\nWORKDIR /app\nCOPY pyproject.toml uv.lock ./\nRUN uv sync --locked --no-dev --no-install-project\nCOPY . .\nCMD [\"/app/.venv/bin/python\", \"worker.py\"]</pre><code>.dockerignore</code>: <code>.venv</code>. Then <code>docker build -t shop-worker .</code>", "Dockerfile:<pre>FROM python:3.13-slim\nRUN pip install --no-cache-dir uv==0.8.17\nWORKDIR /app\nCOPY pyproject.toml uv.lock ./\nRUN uv sync --locked --no-dev --no-install-project\nCOPY . .\nCMD [\"/app/.venv/bin/python\", \"worker.py\"]</pre>ב-<code>.dockerignore</code>: <code>.venv</code>. ואז <code>docker build -t shop-worker .</code>")],
        check: (Q) => { const d = Q.file(W1 + "/Dockerfile") || "", ig = Q.file(W1 + "/.dockerignore") || ""; return /uv\.lock/.test(d) && /uv sync[^\n]*--(locked|frozen)/.test(d) && !/pip install -r/.test(d) && /(^|\n)\/?\.venv\/?\s*(\n|$)/.test(ig) && !!Q.docker.lastBuild(/shop-worker/); } },
      { id: "commit", t: H("Decide: the backend team asks what goes into git.", "החלט: צוות ה-backend שואל מה נכנס ל-git."),
        ask: {
          q: H("Which files do you commit?", "לאילו קבצים עושים commit?"),
          options: [
            H("<code>.venv</code> too, so everyone has the same packages", "גם את <code>.venv</code>, כדי שלכולם יהיו אותם packages"),
            H("<code>pyproject.toml</code> and <code>uv.lock</code>; never <code>.venv</code> (it is generated, OS-specific and full of absolute paths)", "<code>pyproject.toml</code> ו-<code>uv.lock</code>; אף פעם לא את <code>.venv</code> (הוא נוצר אוטומטית, תלוי מערכת הפעלה ומלא בנתיבים מלאים)"),
            H("Only <code>pyproject.toml</code>: the lock is a cache that each machine regenerates", "רק <code>pyproject.toml</code>: ה-lock הוא cache שכל מכונה מייצרת מחדש")
          ], answer: 1,
          why: [H("A venv hard-codes its own absolute path and holds compiled wheels for one OS and CPU. It breaks when moved; it is a build output, like <code>node_modules</code>.", "venv מקודד בתוכו את הנתיב המלא שלו ומחזיק wheels מקומפלים למערכת הפעלה ו-CPU אחד. הוא נשבר כשמזיזים אותו; זה תוצר build, כמו <code>node_modules</code>."), null, H("Regenerating the lock on each machine is exactly the drift you just removed: each machine would resolve to whatever is newest that day.", "לייצר את ה-lock מחדש בכל מכונה זה בדיוק ה-drift שהרגע הסרת: כל מכונה תפתור לגרסה הכי חדשה באותו יום.")],
          explain: H("Right. Commit the intent (<code>pyproject.toml</code>) and the resolution (<code>uv.lock</code>); rebuild the environment anywhere with <code>uv sync --locked</code>. Renovate or Dependabot then bumps the lock in reviewed PRs, instead of production upgrading itself at 3 a.m.", "נכון. עושים commit לכוונה (<code>pyproject.toml</code>) ולפתרון (<code>uv.lock</code>); בונים את הסביבה מחדש בכל מקום עם <code>uv sync --locked</code>. ככה Renovate או Dependabot מעדכנים את ה-lock ב-PR שעובר review, במקום ש-production ישדרג את עצמו בשלוש בלילה.")
        },
        hints: [H("Which file describes the environment, and which one <b>is</b> the environment?", "איזה קובץ מתאר את הסביבה, ואיזה <b>הוא</b> הסביבה?")] }
    ],
    debrief: H(
      "You followed one bug through every layer of Python isolation. The system interpreter belongs to the OS (PEP 668), a venv is a folder whose <code>bin/python</code> sees its own <code>site-packages</code>, and \"activate\" is only a PATH change that cron, systemd and sudo never see, so runners must call the venv's interpreter by absolute path. Then you replaced \"whatever pip resolves today\" with a lockfile (<code>pyproject.toml</code> for intent, <code>uv.lock</code> for the exact resolution) and built an image that installs from that lock, with a cache-friendly layer order and a <code>.dockerignore</code>.",
      "עקבת אחרי באג אחד דרך כל השכבות של בידוד ב-Python. ה-interpreter של המערכת שייך למערכת ההפעלה (PEP 668), venv היא תיקייה שה-<code>bin/python</code> שלה רואה <code>site-packages</code> משלה, ו-\"activate\" הוא רק שינוי של PATH ש-cron, systemd ו-sudo אף פעם לא רואים, ולכן מריצים חייבים לקרוא ל-interpreter של ה-venv לפי נתיב מלא. אחר כך החלפת את \"מה ש-pip יפתור היום\" ב-lockfile (<code>pyproject.toml</code> לכוונה, <code>uv.lock</code> לפתרון המדויק) ובנית image שמתקין מה-lock הזה, עם סדר שכבות שמנצל את ה-cache ועם <code>.dockerignore</code>."),
    followups: [
      { level: 1, q: H("What is a virtual environment, physically?", "מה זה virtual environment, פיזית?"), a: H("A directory with <code>pyvenv.cfg</code> (points at the base interpreter), <code>bin/python</code> (a symlink to it), activation scripts and its own <code>lib/python3.X/site-packages</code>. At startup Python finds <code>pyvenv.cfg</code> next to its executable and uses that site-packages instead of the system one. Nothing else is isolated: same interpreter binary, same OS libraries.", "תיקייה עם <code>pyvenv.cfg</code> (מצביע על ה-interpreter הבסיסי), <code>bin/python</code> (symlink אליו), סקריפטים להפעלה ו-<code>lib/python3.X/site-packages</code> משלה. בעלייה Python מוצא את <code>pyvenv.cfg</code> ליד קובץ ההרצה שלו ומשתמש ב-site-packages הזו במקום בזו של המערכת. שום דבר אחר לא מבודד: אותו בינארי של interpreter, אותן ספריות מערכת.") },
      { level: 2, q: H("A cron job fails with ModuleNotFoundError but the script works when you run it. Walk me through it.", "job של cron נכשל עם ModuleNotFoundError אבל הסקריפט עובד כשאתה מריץ אותו. תסביר את התהליך."), a: H("Reproduce cron's environment: <code>env -i PATH=/usr/bin:/bin /bin/sh -c '&lt;the line&gt;'</code>. Compare <code>which python3</code> and <code>python3 -c 'import sys; print(sys.executable)'</code> in both. The fix is an absolute interpreter path (<code>/srv/app/.venv/bin/python</code>) or <code>uv run --project /srv/app</code> with uv's absolute path; never rely on activation, <code>~/.bashrc</code> or <code>~/.local/bin</code>.", "משחזרים את הסביבה של cron: <code>env -i PATH=/usr/bin:/bin /bin/sh -c '&lt;the line&gt;'</code>. משווים את <code>which python3</code> ואת <code>python3 -c 'import sys; print(sys.executable)'</code> בשתי הסביבות. התיקון הוא נתיב מלא ל-interpreter (<code>/srv/app/.venv/bin/python</code>) או <code>uv run --project /srv/app</code> עם הנתיב המלא של uv; אף פעם לא לסמוך על activate, על <code>~/.bashrc</code> או על <code>~/.local/bin</code>.") },
      { level: 3, q: H("requirements.txt with == pins vs a lockfile: what does the lock give you that pins don't?", "requirements.txt עם == לעומת lockfile: מה ה-lock נותן שה-pins לא?"), a: H("Pins usually cover only direct dependencies, so transitive ones still float (a new pydantic-core or urllib3 can break you). A lock covers the whole graph, records hashes (tampered or re-uploaded wheels fail the install), can hold several platforms and Python versions in one file, and separates intent (pyproject) from resolution, so a bot can bump the lock in a reviewed PR. pip-tools <code>--generate-hashes</code> gets close; uv.lock and poetry.lock do it natively.", "בדרך כלל pins מכסים רק תלויות ישירות, אז העקיפות עדיין זזות (pydantic-core או urllib3 חדשים יכולים לשבור אותך). lock מכסה את כל הגרף, שומר hashes (wheel שזויף או הועלה מחדש נכשל בהתקנה), יכול להחזיק כמה פלטפורמות וגרסאות Python בקובץ אחד, ומפריד בין כוונה (pyproject) לפתרון, כך שבוט יכול לעדכן את ה-lock ב-PR עם review. pip-tools עם <code>--generate-hashes</code> מתקרב; uv.lock ו-poetry.lock עושים את זה מובנה.") },
      { level: 4, q: H("You own the Python platform for 40 services. How do you keep environments reproducible without slowing teams down?", "אתה אחראי על פלטפורמת Python של 40 שירותים. איך שומרים על סביבות שניתנות לשחזור בלי להאט את הצוותים?"), a: H("One toolchain (uv) and one base image per Python minor, rebuilt weekly for OS patches. Every repo commits pyproject + uv.lock; CI runs <code>uv sync --locked</code> and fails on drift; images install from the lock with <code>--no-dev</code> in a cached layer, run as non-root, and the interpreter is called by absolute path. Renovate groups lock bumps per week with auto-merge for patch versions that pass tests. A private index or proxy (with hash checking) protects against yanked or malicious packages, and an SBOM per image lets you answer \"who runs urllib3 2.2?\" in minutes.", "toolchain אחד (uv) ו-base image אחד לכל גרסת minor של Python, שנבנה מחדש כל שבוע בשביל עדכוני מערכת. כל repo עושה commit ל-pyproject ול-uv.lock; ה-CI מריץ <code>uv sync --locked</code> ונכשל על drift; ה-images מתקינים מה-lock עם <code>--no-dev</code> בשכבה שנשמרת ב-cache, רצים בלי root, וה-interpreter נקרא לפי נתיב מלא. Renovate מקבץ עדכוני lock פעם בשבוע עם auto-merge לגרסאות patch שעוברות בדיקות. index פרטי או proxy (עם בדיקת hashes) מגן מ-packages שנמשכו או זדוניים, ו-SBOM לכל image מאפשר לענות על \"מי מריץ urllib3 2.2?\" בתוך דקות.") }
    ],
    tips: [
      H("Always <code>python -m pip</code>, never a bare <code>pip</code>: it installs into the interpreter you name.", "תמיד <code>python -m pip</code>, אף פעם לא <code>pip</code> לבד: הוא מתקין ל-interpreter שקראת לו."),
      H("<code>uv run &lt;cmd&gt;</code> replaces \"activate, then run\": it syncs <code>.venv</code> to the lock first. Try <code>alias ur='uv run'</code>.", "<code>uv run &lt;cmd&gt;</code> מחליף את \"activate ואז run\": הוא מסנכרן קודם את <code>.venv</code> ל-lock. נסה <code>alias ur='uv run'</code>."),
      H("Lost? <code>which -a python3</code> and <code>python -c \"import sys; print(sys.executable)\"</code> tell you which interpreter you are really using.", "הלכת לאיבוד? <code>which -a python3</code> ו-<code>python -c \"import sys; print(sys.executable)\"</code> אומרים לך באיזה interpreter אתה באמת משתמש."),
      H("In cron, systemd and Dockerfiles, call <code>/path/to/.venv/bin/python</code> directly. Activation is for humans.", "ב-cron, ב-systemd וב-Dockerfile, קרא ישירות ל-<code>/path/to/.venv/bin/python</code>. activate זה לבני אדם."),
      H("In CI and Docker: <code>uv sync --locked --no-dev</code>. It fails loudly when someone edited <code>pyproject.toml</code> and forgot <code>uv lock</code>.", "ב-CI וב-Docker: <code>uv sync --locked --no-dev</code>. זה נכשל בקול כשמישהו ערך את <code>pyproject.toml</code> ושכח <code>uv lock</code>."),
      H("Quick venv: <code>alias mkvenv='python3 -m venv .venv && source .venv/bin/activate'</code>.", "venv מהיר: <code>alias mkvenv='python3 -m venv .venv && source .venv/bin/activate'</code>.")
    ],
    solution: [
      "python3 worker.py",
      "pip install -r requirements.txt",
      "sudo pip install -r requirements.txt",
      "python3 -m venv .venv",
      "source .venv/bin/activate",
      "which python",
      "which -a python3",
      "python -m pip install -r requirements.txt",
      "pip list",
      "python worker.py",
      "sleep 60",
      "tail -n 4 cron.log",
      "crontab -l",
      "crontab -e",
      { write: "/var/spool/cron/crontabs/dev", content: "# m h  dom mon dow   command\n* * * * * cd /home/dev/shop-worker && /home/dev/shop-worker/.venv/bin/python worker.py >> /home/dev/shop-worker/cron.log 2>&1\n" },
      "sleep 60",
      "tail -n 3 cron.log",
      { answer: "why-m" },
      "uv init --bare",
      "uv add -r requirements.txt",
      "cat pyproject.toml",
      "head -20 uv.lock",
      "uv sync --locked",
      "uv run worker.py",
      { write: W1 + "/Dockerfile", content: DOCKER_NEW },
      { write: W1 + "/.dockerignore", content: ".venv\n__pycache__/\ncron.log\n" },
      "docker build -t shop-worker .",
      { answer: "commit" }
    ]
  });

  // ======================================================================
  // 2. The request model: a blocking call inside async def
  // ======================================================================
  const D2 = "/home/dev/orders-api";
  const MAIN_OLD = `import requests
from fastapi import FastAPI

app = FastAPI()
INVENTORY = "http://inventory.internal:8081"


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/orders/{order_id}")
async def get_order(order_id: int) -> dict:
    # inventory answers in ~6 s when it is busy
    r = requests.get(f"{INVENTORY}/stock/{order_id}", timeout=10)
    r.raise_for_status()
    return {"order_id": order_id, "stock": r.json()}
`;
  const MAIN_NEW = `from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI

INVENTORY = "http://inventory.internal:8081"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # one client per process: a pool of keep-alive connections
    app.state.http = httpx.AsyncClient(base_url=INVENTORY, timeout=httpx.Timeout(10.0, connect=1.0))
    yield
    await app.state.http.aclose()


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/orders/{order_id}")
async def get_order(order_id: int) -> dict:
    r = await app.state.http.get(f"/stock/{order_id}")
    r.raise_for_status()
    return {"order_id": order_id, "stock": r.json()}
`;
  const GCONF_OLD = `import multiprocessing

bind = "0.0.0.0:8000"
workers = multiprocessing.cpu_count() * 2 + 1
timeout = 30
`;
  const GCONF_NEW = `import os

bind = "0.0.0.0:8000"
# the Pod's CPU limit is 2: one async worker per CPU, overridable per environment
workers = int(os.environ.get("WEB_CONCURRENCY", 2))
worker_class = "uvicorn_worker.UvicornWorker"
timeout = 30
graceful_timeout = 20
`;
  const CALL = /\b(requests|httpx|[\w.]*(client|http|session))\.(get|post|put|patch|delete|request)\s*\(|\btime\.sleep\s*\(/i;
  // how get_order behaves: {blocking: the event loop is stuck for the whole call, broken: a coroutine that was never awaited}
  function orderState(P) {
    const fn = P && P.fn("main.py", "get_order"); if (!fn) return { missing: true };
    const src = code(P, "main.py"), asyncClient = /AsyncClient\s*\(/.test(src);
    let blocking = false, broken = false, awaited = false;
    fn.body.split("\n").forEach(l => {
      if (!CALL.test(l)) return;
      if (/\bawait\b/.test(l)) { awaited = true; return; }
      if (!fn.async) return;
      if (asyncClient && !/\b(requests|httpx)\.|time\.sleep/.test(l)) broken = true; else blocking = true;
    });
    if (/\bawait\s+(asyncio\.to_thread|run_in_threadpool|loop\.run_in_executor)\s*\(/.test(fn.body)) awaited = true;
    return { blocking, broken, awaited, async: fn.async, line: fn.line };
  }
  const STACK_REQ = (line) => ["recv_into (socket.py:719)", "_read_status (http/client.py:292)", "begin (http/client.py:331)", "getresponse (http/client.py:1428)", "_make_request (urllib3/connectionpool.py:534)", "urlopen (urllib3/connectionpool.py:787)", "send (requests/adapters.py:667)", "send (requests/sessions.py:703)", "request (requests/sessions.py:589)", "request (requests/api.py:59)", "get (requests/api.py:73)", `get_order (main.py:${line})`, "run_endpoint_function (fastapi/routing.py:212)", "app (fastapi/routing.py:301)", "app (starlette/routing.py:73)", "handle (starlette/routing.py:288)", "__call__ (starlette/middleware/exceptions.py:62)", "run_asgi (uvicorn/protocols/http/h11_impl.py:403)", "_run (asyncio/events.py:89)", "_run_once (asyncio/base_events.py:2044)", "run_forever (asyncio/base_events.py:683)", "run_until_complete (asyncio/base_events.py:712)", "run (asyncio/runners.py:118)", "run (uvicorn/server.py:66)"];

  I.labs.push({
    id: "py-request-model-lab", topic: "python", level: 3, icon: "🚦", minutes: 35,
    title: H("\"One slow endpoint freezes everything\": the Python request model, async, WSGI vs ASGI and gunicorn workers", "\"endpoint אחד איטי מקפיא הכל\": מודל הבקשות של Python, async, WSGI מול ASGI ו-workers של gunicorn"),
    brief: H(
      "Pager: <i>orders-api p99 latency 6 s, /health timing out, Pods restarted by the liveness probe</i>. The backend team says only <code>/orders/{id}</code> calls the slow inventory service, so why is <code>/health</code> slow too? You are in a dev container with the same limits as the Pod (2 CPUs, 1 GiB), in <code>~/orders-api</code> (a FastAPI app, managed with uv). Reproduce it, find the line with py-spy, fix it, then fix the gunicorn config that production uses.",
      "Pager: <i>orders-api p99 latency 6 s, /health timing out, Pods restarted by the liveness probe</i>. צוות ה-backend אומר שרק <code>/orders/{id}</code> קורא לשירות ה-inventory האיטי, אז למה גם <code>/health</code> איטי? אתה בתוך container לפיתוח עם אותן מגבלות כמו ה-Pod (2 CPUs, 1 GiB), בתיקייה <code>~/orders-api</code> (אפליקציית FastAPI שמנוהלת עם uv). שחזר את הבעיה, מצא את השורה עם py-spy, תקן אותה, ואחר כך תקן את הגדרות gunicorn ש-production משתמש בהן."),
    lessons: ["py-request-model", "py-production-services", "py-asyncio-deep", "python-web-frameworks"],
    commands: ["cat main.py", "uv run uvicorn main:app --port 8000 &", "curl -s localhost:8000/health", "time curl -s localhost:8000/orders/7", "curl -s -o /dev/null localhost:8000/orders/7 &", "jobs / wait / kill %1 / pkill -f uvicorn", "pgrep -af uvicorn", "sudo py-spy dump --pid <pid>", "uv add httpx", "nano main.py", "cat /sys/fs/cgroup/cpu.max / nproc", "nano gunicorn.conf.py", "uv run gunicorn main:app &"],
    view: [],
    stepSec: 1,
    setup(W, E) {
      E.addHost(W, "orders-api-dev", { user: "dev" }); W.at = "orders-api-dev";
      E.code.project(W, D2, {
        lang: "python",
        files: {
          "main.py": MAIN_OLD, "gunicorn.conf.py": GCONF_OLD,
          "pyproject.toml": `[project]\nname = "orders-api"\nversion = "1.8.0"\nrequires-python = ">=3.13"\ndependencies = [\n    "fastapi>=0.115.12",\n    "gunicorn>=23.0.0",\n    "requests>=2.32.3",\n    "uvicorn>=0.34.2",\n]\n`
        },
        workerMiB: 140,
        app: (P) => { const st = orderState(P); return (req) => {
          if (req.path === "/health") return { status: 200, body: '{"status":"ok"}', ms: 2 };
          const m = req.path.match(/^\/orders\/(\d+)$/);
          if (!m) return null;
          if (st.missing) return null;
          if (st.broken) return { status: 500, body: "Internal Server Error", ms: 3, log: ["ERROR:    Exception in ASGI application", "Traceback (most recent call last):", `  File "/home/dev/orders-api/main.py", line ${st.line + 2}, in get_order`, "    r.raise_for_status()", "AttributeError: 'coroutine' object has no attribute 'raise_for_status'", "RuntimeWarning: coroutine 'AsyncClient.get' was never awaited"] };
          return { status: 200, body: `{"order_id":${m[1]},"stock":{"sku":"SKU-${m[1]}","available":12}}`, ms: 6000, blocking: !!st.blocking };
        }; },
        stack: (P) => { const s = P.src("main.py") || "", n = s.split("\n").findIndex(l => CALL.test(l) && !/await/.test(l)) + 1; return /time\.sleep/.test(s.split("\n")[n - 1] || "") ? ["sleep (<built-in>)", `get_order (main.py:${n})`].concat(STACK_REQ(n).slice(12)) : STACK_REQ(n); }
      });
      E.code.uvProject(W, D2);
      E.host(W).cwd = D2;
      E.write(W, "/sys/fs/cgroup/cpu.max", "200000 100000\n");
      E.write(W, "/sys/fs/cgroup/memory.max", "1073741824\n");
      W.code.cpus = 16;
    },
    tasks: [
      { id: "start", t: H("Start the app the way the team runs it locally: <code>uv run uvicorn main:app --port 8000 &</code> (the <code>&amp;</code> keeps your prompt). Then <code>curl</code> <code>/health</code> once.", "הרם את האפליקציה כמו שהצוות מריץ אותה מקומית: <code>uv run uvicorn main:app --port 8000 &</code> (ה-<code>&amp;</code> משאיר לך את ה-prompt). אחר כך תעשה <code>curl</code> ל-<code>/health</code> פעם אחת."),
        why: H("uvicorn started <b>one</b> process with <b>one</b> thread running an asyncio event loop. Every request to this process is a task on that loop. The loop can juggle thousands of requests, but only while each one keeps giving control back at an <code>await</code>.", "uvicorn הרים תהליך <b>אחד</b> עם thread <b>אחד</b> שמריץ event loop של asyncio. כל בקשה לתהליך הזה היא task על ה-loop. ה-loop יכול ללהטט באלפי בקשות, אבל רק כל עוד כל אחת מחזירה לו את השליטה ב-<code>await</code>."),
        hints: [H("Run it in the background with a trailing <code>&amp;</code>, then curl port 8000.", "הרץ אותו ברקע עם <code>&amp;</code> בסוף, ואז curl ל-port 8000."), H("<code>uv run uvicorn main:app --port 8000 &</code>, then <code>curl -s localhost:8000/health</code>", "<code>uv run uvicorn main:app --port 8000 &</code>, ואז <code>curl -s localhost:8000/health</code>")],
        check: (Q) => Q.code.some("serve", x => x.server === "uvicorn" && x.port === 8000) && Q.code.some("curl", x => x.path === "/health" && x.status === 200) },
      { id: "repro", t: H("Reproduce the page. Send a slow order request <b>in the background</b> (<code>curl -s -o /dev/null localhost:8000/orders/7 &</code>), and right after it time a health check: <code>time curl -s localhost:8000/health</code>.", "שחזר את ה-page. שלח בקשת הזמנה איטית <b>ברקע</b> (<code>curl -s -o /dev/null localhost:8000/orders/7 &</code>), ומיד אחריה תמדוד בדיקת health: <code>time curl -s localhost:8000/health</code>."),
        why: H("<code>/health</code> does nothing, yet it took seconds: it waited in line behind <code>/orders/7</code>. In production that is exactly the liveness probe timing out and Kubernetes killing healthy Pods, which makes everything worse.", "<code>/health</code> לא עושה כלום, ובכל זאת לקח לו שניות: הוא חיכה בתור מאחורי <code>/orders/7</code>. ב-production זה בדיוק ה-liveness probe שנכשל על timeout ו-Kubernetes שהורג Pods בריאים, מה שרק מחמיר את המצב."),
        hints: [H("Two commands: one slow request with <code>&amp;</code> at the end, then a timed fast one.", "שתי פקודות: בקשה איטית אחת עם <code>&amp;</code> בסוף, ואז אחת מהירה עם מדידת זמן."), H("<code>curl -s -o /dev/null localhost:8000/orders/7 &</code>, then <code>time curl -s localhost:8000/health</code>", "<code>curl -s -o /dev/null localhost:8000/orders/7 &</code>, ואז <code>time curl -s localhost:8000/health</code>")],
        check: (Q) => Q.code.some("curl", x => x.path === "/health" && x.status === 200 && x.wait > 1) },
      { id: "pyspy", t: H("Find the guilty line without reading code: start another slow request in the background, find the server's pid (<code>pgrep -af uvicorn</code>), and dump its Python stack with <code>sudo py-spy dump --pid &lt;pid&gt;</code> while the request is still running.", "מצא את השורה האשמה בלי לקרוא קוד: הפעל עוד בקשה איטית ברקע, מצא את ה-pid של השרת (<code>pgrep -af uvicorn</code>), ותעשה dump ל-stack של ה-Python שלו עם <code>sudo py-spy dump --pid &lt;pid&gt;</code> בזמן שהבקשה עדיין רצה."),
        why: H("Read the stack from the bottom: <code>run_forever</code> (the event loop) ← <code>get_order (main.py:16)</code> ← <code>requests.get</code> ← <code>socket.recv_into</code>. The only thread of the process is inside a socket read, called synchronously from an <code>async def</code>. While it waits for inventory, nothing else on the loop can run. py-spy needs root because it reads another process's memory (ptrace).", "קרא את ה-stack מלמטה: <code>run_forever</code> (ה-event loop) ← <code>get_order (main.py:16)</code> ← <code>requests.get</code> ← <code>socket.recv_into</code>. ה-thread היחיד של התהליך נמצא בתוך קריאה מ-socket, שנקראה בצורה סינכרונית מתוך <code>async def</code>. כל עוד הוא מחכה ל-inventory, שום דבר אחר על ה-loop לא יכול לרוץ. py-spy צריך root כי הוא קורא זיכרון של תהליך אחר (ptrace)."),
        hints: [H("The request must still be running when you dump: background it first, then find the pid, then dump. You have about 6 seconds.", "הבקשה צריכה עדיין לרוץ כשאתה עושה dump: קודם שלח אותה ברקע, אחר כך מצא את ה-pid, ואז dump. יש לך בערך 6 שניות."), H("<code>curl -s -o /dev/null localhost:8000/orders/8 &</code>, <code>pgrep -af uvicorn</code>, <code>sudo py-spy dump --pid &lt;the pid&gt;</code>", "<code>curl -s -o /dev/null localhost:8000/orders/8 &</code>, <code>pgrep -af uvicorn</code>, <code>sudo py-spy dump --pid &lt;the pid&gt;</code>")],
        check: (Q) => Q.code.some("pyspy", x => x.blocking) },
      { id: "why-loop", t: H("Decide: why did a slow call in <b>one</b> endpoint delay <b>every</b> endpoint?", "החלט: למה קריאה איטית ב-endpoint <b>אחד</b> עיכבה את <b>כל</b> ה-endpoints?"),
        ask: {
          q: H("What really happened inside the process?", "מה באמת קרה בתוך התהליך?"),
          options: [
            H("The GIL: Python can only run one request at a time, async or not", "ה-GIL: Python יכול להריץ רק בקשה אחת בכל פעם, async או לא"),
            H("<code>requests.get</code> is a blocking call made inside <code>async def</code>: it never yields to the event loop, so the loop's only thread is stuck for 6 s and no other request is even read", "<code>requests.get</code> היא קריאה חוסמת שנעשתה בתוך <code>async def</code>: היא אף פעם לא מחזירה שליטה ל-event loop, אז ה-thread היחיד של ה-loop תקוע 6 שניות ואף בקשה אחרת אפילו לא נקראת"),
            H("uvicorn has a request queue of 1 by default", "ל-uvicorn יש כברירת מחדל תור בקשות בגודל 1")
          ], answer: 1,
          why: [H("The GIL is released during socket I/O; a threaded server would have served <code>/health</code> meanwhile. The problem is that this code runs on the loop thread itself.", "ה-GIL משתחרר בזמן I/O של socket; שרת עם threads היה מגיש את <code>/health</code> בינתיים. הבעיה היא שהקוד הזה רץ על ה-thread של ה-loop עצמו."), null, H("No such limit: uvicorn accepts many connections. They just wait for a loop that never comes back.", "אין מגבלה כזאת: uvicorn מקבל הרבה חיבורים. הם פשוט מחכים ל-loop שלא חוזר.")],
          explain: H("Right. <code>async def</code> is a promise to the loop: \"I will only wait with <code>await</code>\". A blocking call (requests, <code>time.sleep</code>, a sync DB driver, heavy CPU) breaks it. FastAPI's escape hatch is to write the endpoint as plain <code>def</code>: then it runs in a threadpool (40 threads by default) and the loop stays free.", "נכון. <code>async def</code> זו הבטחה ל-loop: \"אני אחכה רק עם <code>await</code>\". קריאה חוסמת (requests, <code>time.sleep</code>, driver סינכרוני של DB, חישוב כבד) שוברת אותה. דרך המילוט של FastAPI היא לכתוב את ה-endpoint כ-<code>def</code> רגיל: ואז הוא רץ ב-threadpool (40 threads כברירת מחדל) וה-loop נשאר פנוי.")
        },
        hints: [H("How many threads run the event loop, and what does a blocking socket read do to that thread?", "כמה threads מריצים את ה-event loop, ומה קריאה חוסמת מ-socket עושה ל-thread הזה?")] },
      { id: "fix", t: H("Fix <code>get_order</code> so it awaits the inventory call: add httpx (<code>uv add httpx</code>), create one <code>httpx.AsyncClient</code> for the app (a lifespan handler is the clean way), and <code>await</code> its <code>.get()</code>. Then restart the server (<code>kill %1</code> and start it again, or use <code>--reload</code>).", "תקן את <code>get_order</code> כך שיחכה לקריאה ל-inventory עם await: הוסף httpx (<code>uv add httpx</code>), צור <code>httpx.AsyncClient</code> אחד לאפליקציה (handler של lifespan זו הדרך הנקייה), ותעשה <code>await</code> ל-<code>.get()</code> שלו. אחר כך הפעל מחדש את השרת (<code>kill %1</code> והרמה מחדש, או <code>--reload</code>)."),
        why: H("Now the handler suspends at <code>await</code> while inventory thinks, and the loop serves other requests meanwhile. One client per process matters too: it keeps a pool of keep-alive connections instead of a new TCP (and TLS) handshake per call. A running process keeps the code it started with: without a restart (or <code>--reload</code>) your edit changes nothing.", "עכשיו ה-handler מושהה ב-<code>await</code> בזמן ש-inventory חושב, וה-loop מגיש בינתיים בקשות אחרות. client אחד לתהליך חשוב גם הוא: הוא מחזיק pool של חיבורי keep-alive במקום handshake חדש של TCP (ו-TLS) בכל קריאה. תהליך שרץ שומר את הקוד שאיתו הוא עלה: בלי restart (או <code>--reload</code>) העריכה שלך לא משנה כלום."),
        hints: [H("Two other valid fixes: make the endpoint a plain <code>def</code> (FastAPI runs it in a threadpool), or <code>await asyncio.to_thread(requests.get, url)</code>. For an async framework, an async client is the real fix.", "יש עוד שני תיקונים תקינים: להפוך את ה-endpoint ל-<code>def</code> רגיל (FastAPI מריץ אותו ב-threadpool), או <code>await asyncio.to_thread(requests.get, url)</code>. ב-framework אסינכרוני, client אסינכרוני הוא התיקון האמיתי."),
          H("In <code>get_order</code>: <code>r = await app.state.http.get(f\"/stock/{order_id}\")</code>, with <code>app.state.http = httpx.AsyncClient(base_url=INVENTORY, timeout=httpx.Timeout(10.0, connect=1.0))</code> created in a <code>lifespan</code>. Don't forget <code>await</code>: without it you get a coroutine, not a response.", "ב-<code>get_order</code>: <code>r = await app.state.http.get(f\"/stock/{order_id}\")</code>, כש-<code>app.state.http = httpx.AsyncClient(base_url=INVENTORY, timeout=httpx.Timeout(10.0, connect=1.0))</code> נוצר בתוך <code>lifespan</code>. אל תשכח <code>await</code>: בלעדיו מקבלים coroutine, לא תשובה."),
          H("<code>uv add httpx</code>, edit <code>main.py</code> (see the hint above), then <code>kill %1</code> and <code>uv run uvicorn main:app --port 8000 &</code>", "<code>uv add httpx</code>, ערוך את <code>main.py</code> (ראה את הרמז הקודם), ואז <code>kill %1</code> ו-<code>uv run uvicorn main:app --port 8000 &</code>")],
        check: (Q) => { const P = Q.code.procP(8000), st = P && orderState(P); return !!st && !st.missing && !st.blocking && !st.broken && Q.code.pyproject(D2).deps.some(d => /^httpx/.test(d)) && Q.code.server(8000).server === "uvicorn"; } },
      { id: "verify", t: H("Prove it: the same experiment as before. A slow order in the background, then <code>time curl -s localhost:8000/health</code>.", "תוכיח: אותו ניסוי כמו קודם. הזמנה איטית ברקע, ואז <code>time curl -s localhost:8000/health</code>."),
        why: H("<code>/health</code> answers in milliseconds while <code>/orders</code> is still waiting for inventory. The slow dependency is still slow, but it only costs the requests that need it. Your probes stay green, and the slow orders show up where they belong: in that endpoint's latency.", "<code>/health</code> עונה במילישניות בזמן ש-<code>/orders</code> עדיין מחכה ל-inventory. התלות האיטית עדיין איטית, אבל היא עולה רק לבקשות שצריכות אותה. ה-probes נשארים ירוקים, וההזמנות האיטיות מופיעות איפה שהן צריכות: ב-latency של ה-endpoint הזה."),
        hints: [H("Exactly the two commands of the reproduce step.", "בדיוק שתי הפקודות של שלב השחזור."), H("<code>curl -s -o /dev/null localhost:8000/orders/9 &</code>, then <code>time curl -s localhost:8000/health</code>", "<code>curl -s -o /dev/null localhost:8000/orders/9 &</code>, ואז <code>time curl -s localhost:8000/health</code>")],
        check: (Q) => Q.code.some("curl", x => x.path === "/health" && x.status === 200 && x.busyBg >= 1 && x.sec < 0.5 && x.server === "uvicorn") },
      { id: "wsgi", t: H("Decide: the team wants to run this app under gunicorn's default worker, like their old Flask services. What is the difference between WSGI and ASGI?", "החלט: הצוות רוצה להריץ את האפליקציה הזאת עם ה-worker ברירת המחדל של gunicorn, כמו שירותי ה-Flask הישנים שלהם. מה ההבדל בין WSGI ל-ASGI?"),
        ask: {
          q: H("Which statement is right?", "איזו טענה נכונה?"),
          options: [
            H("They are two names for the same interface", "אלה שני שמות לאותו ממשק"),
            H("WSGI is a synchronous call, <code>app(environ, start_response)</code>, one request per thread or process until it returns. ASGI is <code>async app(scope, receive, send)</code>: requests are coroutines on an event loop, which also allows websockets and streaming. A WSGI server can't call an ASGI app.", "WSGI היא קריאה סינכרונית, <code>app(environ, start_response)</code>, בקשה אחת ל-thread או לתהליך עד שהיא חוזרת. ASGI היא <code>async app(scope, receive, send)</code>: בקשות הן coroutines על event loop, מה שמאפשר גם websockets ו-streaming. שרת WSGI לא יכול לקרוא לאפליקציית ASGI."),
            H("ASGI is just WSGI with HTTP/2 support", "ASGI זה פשוט WSGI עם תמיכה ב-HTTP/2")
          ], answer: 1,
          why: [H("Different call signatures: one is a plain function call that returns the body, the other is a coroutine that talks through <code>receive</code>/<code>send</code>.", "חתימות שונות: אחת היא קריאה רגילה לפונקציה שמחזירה את ה-body, השנייה היא coroutine שמדברת דרך <code>receive</code>/<code>send</code>."), null, H("HTTP/2 is the server's business (e.g. hypercorn). The difference is the call model: sync function vs coroutine with an event loop.", "HTTP/2 זה עניין של השרת (למשל hypercorn). ההבדל הוא במודל הקריאה: פונקציה סינכרונית מול coroutine עם event loop.")],
          explain: H("Right. Flask and Django (classic) are WSGI: concurrency comes from processes × threads. FastAPI and Starlette are ASGI: concurrency comes from the event loop. gunicorn is just a process manager; its worker class picks the protocol. You will see it break in a minute.", "נכון. Flask ו-Django (הקלאסי) הם WSGI: המקביליות מגיעה מתהליכים כפול threads. FastAPI ו-Starlette הם ASGI: המקביליות מגיעה מה-event loop. gunicorn הוא רק מנהל תהליכים; ה-class של ה-worker שלו בוחר את הפרוטוקול. עוד רגע תראה את זה נשבר.")
        },
        hints: [H("Look at the call signatures of the two interfaces.", "תסתכל על חתימות הקריאה של שני הממשקים.")] },
      { id: "gunicorn-bad", t: H("Production runs <code>gunicorn</code> with the repo's <code>gunicorn.conf.py</code>. Stop uvicorn (<code>pkill -f uvicorn</code>), read the config, start <code>uv run gunicorn main:app &</code> (it loads <code>gunicorn.conf.py</code> by itself) and <code>curl</code> <code>/health</code>. Two things are wrong.", "ב-production מריצים <code>gunicorn</code> עם ה-<code>gunicorn.conf.py</code> של ה-repo. עצור את uvicorn (<code>pkill -f uvicorn</code>), קרא את ההגדרות, הרם <code>uv run gunicorn main:app &</code> (הוא טוען את <code>gunicorn.conf.py</code> לבד) ותעשה <code>curl</code> ל-<code>/health</code>. שני דברים לא בסדר."),
        why: H("First, <b>33 workers</b>: <code>cpu_count()</code> returned 16, the node's cores, and the 1 GiB limit can't hold 33 × 140 MiB, so the kernel OOM-kills workers in a loop. Second, every request is a 500 with <code>FastAPI.__call__() missing 1 required positional argument: 'send'</code>: the default <code>sync</code> worker speaks WSGI and called an ASGI app with two arguments instead of three.", "קודם כל, <b>33 workers</b>: <code>cpu_count()</code> החזיר 16, מספר הליבות של ה-node, ומגבלה של 1 GiB לא מחזיקה 33 כפול 140 MiB, אז ה-kernel הורג workers עם OOM בלולאה. שנית, כל בקשה מחזירה 500 עם <code>FastAPI.__call__() missing 1 required positional argument: 'send'</code>: ה-worker ברירת המחדל, <code>sync</code>, מדבר WSGI וקרא לאפליקציית ASGI עם שני ארגומנטים במקום שלושה."),
        hints: [H("<code>pkill -f uvicorn</code>, <code>cat gunicorn.conf.py</code>, then start gunicorn in the background.", "<code>pkill -f uvicorn</code>, <code>cat gunicorn.conf.py</code>, ואז הרם את gunicorn ברקע."), H("<code>uv run gunicorn main:app &</code>, then <code>curl -s localhost:8000/health</code>", "<code>uv run gunicorn main:app &</code>, ואז <code>curl -s localhost:8000/health</code>")],
        check: (Q) => Q.code.some("gunicorn", x => !x.asgi) && Q.code.some("curl", x => x.server === "gunicorn" && x.status === 500) },
      { id: "gunicorn-fix", t: H("Size it from the <b>container</b>, not the node: read <code>/sys/fs/cgroup/cpu.max</code> and compare with <code>nproc</code>. Then fix <code>gunicorn.conf.py</code>: an ASGI worker class (<code>uvicorn_worker.UvicornWorker</code>, after <code>uv add uvicorn-worker</code>) and <code>workers</code> from <code>WEB_CONCURRENCY</code> with a default that fits 2 CPUs and 1 GiB. Restart gunicorn and check <code>/health</code>.", "תקבע את הגודל לפי ה-<b>container</b>, לא לפי ה-node: קרא את <code>/sys/fs/cgroup/cpu.max</code> והשווה ל-<code>nproc</code>. אחר כך תקן את <code>gunicorn.conf.py</code>: class של worker ל-ASGI (<code>uvicorn_worker.UvicornWorker</code>, אחרי <code>uv add uvicorn-worker</code>) ו-<code>workers</code> מתוך <code>WEB_CONCURRENCY</code> עם ברירת מחדל שמתאימה למגבלה של 2 CPUs ולזיכרון של 1 GiB. הרם את gunicorn מחדש ובדוק את <code>/health</code>."),
        why: H("<code>cpu.max</code> = <code>200000 100000</code>: 200 ms of CPU per 100 ms period, i.e. <b>2 CPUs</b>. <code>nproc</code> and <code>os.cpu_count()</code> still say 16, because they count the cores you may be scheduled on, not your CFS quota. 33 workers on 2 CPUs would also be throttled all day. With async workers, about one per CPU is right; the classic <code>2n+1</code> formula is for sync workers that sit in blocking I/O. <code>WEB_CONCURRENCY</code> lets each environment override it without a rebuild.", "<code>cpu.max</code> = <code>200000 100000</code>: 200 ms של CPU לכל תקופה של 100 ms, כלומר <b>2 CPUs</b>. <code>nproc</code> ו-<code>os.cpu_count()</code> עדיין אומרים 16, כי הם סופרים את הליבות שמותר לתזמן אותך עליהן, לא את ה-quota של CFS. 33 workers על 2 CPUs גם היו נחנקים ב-throttling כל היום. עם workers אסינכרוניים, בערך אחד לכל CPU זה נכון; הנוסחה הקלאסית <code>2n+1</code> מיועדת ל-workers סינכרוניים שיושבים ב-I/O חוסם. <code>WEB_CONCURRENCY</code> מאפשר לכל סביבה לשנות את המספר בלי build מחדש."),
        hints: [H("Two lines change in the config: <code>workers</code> and a new <code>worker_class</code>. Stop the broken gunicorn first (<code>pkill -f gunicorn</code>).", "שתי שורות משתנות בהגדרות: <code>workers</code> ו-<code>worker_class</code> חדש. עצור קודם את ה-gunicorn השבור (<code>pkill -f gunicorn</code>)."),
          H("<code>workers = int(os.environ.get(\"WEB_CONCURRENCY\", 2))</code> (with <code>import os</code>) and <code>worker_class = \"uvicorn_worker.UvicornWorker\"</code>. Then <code>uv add uvicorn-worker</code>, <code>uv run gunicorn main:app &</code>, <code>curl -s localhost:8000/health</code>.", "<code>workers = int(os.environ.get(\"WEB_CONCURRENCY\", 2))</code> (עם <code>import os</code>) ו-<code>worker_class = \"uvicorn_worker.UvicornWorker\"</code>. ואז <code>uv add uvicorn-worker</code>, <code>uv run gunicorn main:app &</code>, <code>curl -s localhost:8000/health</code>.")],
        check: (Q) => Q.ran(/cpu\.max/) && Q.code.some("gunicorn", x => x.asgi && !x.oom && x.workers >= 2 && x.workers <= 5) && Q.code.after("gunicorn", x => x.asgi && !x.oom, "curl", x => x.server === "gunicorn" && x.status === 200) },
      { id: "why-cpu", t: H("Decide: a teammate asks why <code>os.cpu_count()</code> said 16 inside a Pod limited to 2 CPUs.", "החלט: חבר צוות שואל למה <code>os.cpu_count()</code> אמר 16 בתוך Pod שמוגבל ל-2 CPUs."),
        ask: {
          q: H("What is the reason?", "מה הסיבה?"),
          options: [
            H("A CPU <b>limit</b> is a CFS quota (time per period), not a set of cores. The process can still be scheduled on all 16 cores, so <code>cpu_count()</code> and <code>nproc</code> report 16. Read <code>/sys/fs/cgroup/cpu.max</code>, or pass the number in (<code>WEB_CONCURRENCY</code>, the Downward API's <code>limits.cpu</code>).", "<b>limit</b> של CPU הוא quota של CFS (זמן לכל תקופה), לא קבוצה של ליבות. עדיין אפשר לתזמן את התהליך על כל 16 הליבות, ולכן <code>cpu_count()</code> ו-<code>nproc</code> מדווחים 16. קורא את <code>/sys/fs/cgroup/cpu.max</code>, או מעביר את המספר מבחוץ (<code>WEB_CONCURRENCY</code>, או <code>limits.cpu</code> דרך ה-Downward API)."),
            H("A bug in Python that was fixed in 3.13", "באג ב-Python שתוקן ב-3.13"),
            H("Kubernetes didn't apply the limit because there was no request", "Kubernetes לא החיל את ה-limit כי לא היה request")
          ], answer: 0,
          why: [null, H("It is not a bug: the API answers a different question (how many CPUs can I run on). 3.13 added <code>os.process_cpu_count()</code>, which honours affinity, but still not the CFS quota.", "זה לא באג: ה-API עונה על שאלה אחרת (על כמה CPUs מותר לי לרוץ). ב-3.13 נוסף <code>os.process_cpu_count()</code>, שמכבד affinity, אבל עדיין לא את ה-quota של CFS."), H("A limit without a request is applied (the request then defaults to the limit). The quota was there; <code>cpu_count()</code> just doesn't read it.", "limit בלי request כן מוחל (ואז ה-request מקבל את ערך ה-limit). ה-quota הייתה שם; <code>cpu_count()</code> פשוט לא קורא אותה.")],
          explain: H("Right. Same trap in Node (<code>os.cpus()</code>), in Java before container support, in Go before 1.25 (GOMAXPROCS), and in every \"workers = cores × 2\" config. Size worker pools from the limit, and set it explicitly.", "נכון. אותה מלכודת ב-Node (<code>os.cpus()</code>), ב-Java לפני התמיכה ב-containers, ב-Go לפני 1.25 (GOMAXPROCS), ובכל הגדרה של \"workers = cores × 2\". קובעים גודל של pool לפי ה-limit, ומגדירים אותו במפורש.")
        },
        hints: [H("Compare what <code>nproc</code> printed with what <code>cpu.max</code> says.", "השווה בין מה ש-<code>nproc</code> הדפיס לבין מה שכתוב ב-<code>cpu.max</code>.")] }
    ],
    debrief: H(
      "You saw the Python request model from the inside. An async server has one event loop per process, and every request is a coroutine on it, so one blocking call in an <code>async def</code> (requests, <code>time.sleep</code>, a sync driver) stalls every request in that process, health checks included. py-spy showed the exact line without a restart. The fix is to await an async client (or run blocking code in a threadpool with plain <code>def</code> or <code>asyncio.to_thread</code>). Then you met the process layer: gunicorn is a process manager, its worker class decides WSGI vs ASGI, and the worker count must come from the container's CPU and memory limits (cgroup), not from <code>cpu_count()</code>.",
      "ראית את מודל הבקשות של Python מבפנים. לשרת אסינכרוני יש event loop אחד לכל תהליך, וכל בקשה היא coroutine עליו, ולכן קריאה חוסמת אחת בתוך <code>async def</code> (requests, <code>time.sleep</code>, driver סינכרוני) תוקעת כל בקשה בתהליך, כולל בדיקות ה-health. py-spy הראה את השורה המדויקת בלי restart. התיקון הוא await על client אסינכרוני (או להריץ קוד חוסם ב-threadpool עם <code>def</code> רגיל או <code>asyncio.to_thread</code>). אחר כך פגשת את שכבת התהליכים: gunicorn הוא מנהל תהליכים, ה-class של ה-worker קובע WSGI או ASGI, ומספר ה-workers חייב לבוא ממגבלות ה-CPU והזיכרון של ה-container (cgroup), לא מ-<code>cpu_count()</code>."),
    followups: [
      { level: 1, q: H("What is the difference between <code>def</code> and <code>async def</code> endpoints in FastAPI?", "מה ההבדל בין endpoint עם <code>def</code> לבין <code>async def</code> ב-FastAPI?"), a: H("<code>async def</code> runs on the event loop thread and must only wait with <code>await</code>. Plain <code>def</code> is run in a threadpool (AnyIO, 40 threads by default), so blocking code there is safe up to the pool size. Rule: async libraries in <code>async def</code>, blocking libraries in <code>def</code>.", "<code>async def</code> רץ על ה-thread של ה-event loop וחייב לחכות רק עם <code>await</code>. <code>def</code> רגיל רץ ב-threadpool (של AnyIO, 40 threads כברירת מחדל), ולכן קוד חוסם שם בטוח עד גודל ה-pool. הכלל: ספריות אסינכרוניות ב-<code>async def</code>, ספריות חוסמות ב-<code>def</code>.") },
      { level: 2, q: H("How would you catch a blocked event loop in production before users do?", "איך תתפוס event loop חסום ב-production לפני שהמשתמשים יתפסו?"), a: H("Measure loop lag: a background task that sleeps 100 ms and records how late it wakes up (export it as a histogram). Turn on asyncio debug mode in staging (<code>PYTHONASYNCIODEBUG=1</code> logs callbacks slower than 100 ms). Keep liveness probes cheap and with a generous timeout, alert on p99 of trivial endpoints, and keep py-spy (or <code>py-spy dump</code> via an ephemeral debug container) in the runbook.", "מודדים loop lag: task ברקע שישן 100 ms ורושם באיחור של כמה הוא התעורר (מייצאים כ-histogram). מפעילים debug mode של asyncio ב-staging (<code>PYTHONASYNCIODEBUG=1</code> רושם ללוג callbacks שלוקחים יותר מ-100 ms). שומרים liveness probes זולים עם timeout נדיב, מתריעים על p99 של endpoints טריוויאליים, ומחזיקים את py-spy (או <code>py-spy dump</code> דרך debug container זמני) ב-runbook.") },
      { level: 3, q: H("Processes, threads or async: how do you pick the concurrency model of a Python service?", "תהליכים, threads או async: איך בוחרים מודל מקביליות לשירות Python?"), a: H("Processes give real CPU parallelism (the GIL is per process) at the cost of memory; size them from the CPU limit. Inside a process, async handles thousands of slow I/O waits cheaply but needs async libraries end to end; threads work with blocking libraries but each costs a stack and contends on the GIL. Typical: N async workers ≈ CPU limit for I/O-bound APIs; push CPU-heavy work to a queue and worker processes. Free-threaded 3.13t/3.14t changes the thread story but is not the default yet.", "תהליכים נותנים מקביליות CPU אמיתית (ה-GIL הוא לכל תהליך) במחיר של זיכרון; קובעים את מספרם לפי ה-CPU limit. בתוך תהליך, async מטפל באלפי המתנות I/O איטיות בזול אבל דורש ספריות אסינכרוניות מקצה לקצה; threads עובדים עם ספריות חוסמות אבל כל אחד עולה stack ומתחרה על ה-GIL. בדרך כלל: N workers אסינכרוניים ≈ ה-CPU limit ל-API שתלוי ב-I/O; עבודת CPU כבדה מעבירים לתור ולתהליכי worker. ה-builds בלי GIL של 3.13t/3.14t משנים את הסיפור של threads, אבל הם עדיין לא ברירת המחדל.") },
      { level: 4, q: H("The liveness probe killed healthy Pods during an inventory slowdown. What would you change in the platform, not just in this service?", "ה-liveness probe הרג Pods בריאים בזמן האטה של inventory. מה היית משנה בפלטפורמה, לא רק בשירות הזה?"), a: H("Liveness should mean \"this process is wedged and a restart helps\", so it must not share a queue with business traffic: serve probes from a separate tiny server or thread, or use a generous failureThreshold. Readiness is for load shedding. Add per-dependency timeouts and bulkheads (a capped semaphore for inventory calls) so one dependency can't take every worker. Put loop-lag and per-dependency latency on the standard service dashboard, and lint for blocking calls in <code>async def</code> in CI (ruff's ASYNC rules flag <code>requests</code> and <code>time.sleep</code> inside coroutines).", "liveness צריך להגיד \"התהליך תקוע ו-restart יעזור\", ולכן אסור לו לחלוק תור עם התעבורה העסקית: מגישים probes משרת קטן או thread נפרד, או נותנים failureThreshold נדיב. readiness נועד להורדת עומס. מוסיפים timeouts לכל תלות ו-bulkheads (semaphore מוגבל לקריאות ל-inventory) כדי שתלות אחת לא תתפוס את כל ה-workers. שמים loop lag ו-latency לכל תלות בדשבורד הסטנדרטי של שירות, ובודקים ב-CI קריאות חוסמות בתוך <code>async def</code> (חוקי ה-ASYNC של ruff מסמנים <code>requests</code> ו-<code>time.sleep</code> בתוך coroutines).") }
    ],
    tips: [
      H("<code>sudo py-spy dump --pid $(pgrep -f uvicorn)</code> shows every thread's Python stack in a running process. <code>py-spy top --pid</code> is the live view.", "<code>sudo py-spy dump --pid $(pgrep -f uvicorn)</code> מראה את ה-stack של Python של כל thread בתהליך שרץ. <code>py-spy top --pid</code> זו התצוגה החיה."),
      H("Time any request: <code>curl -s -o /dev/null -w '%{http_code} %{time_total}\\n' localhost:8000/health</code>, or prefix with <code>time</code>.", "מדידת זמן לכל בקשה: <code>curl -s -o /dev/null -w '%{http_code} %{time_total}\\n' localhost:8000/health</code>, או <code>time</code> לפני הפקודה."),
      H("While developing: <code>uv run uvicorn main:app --reload</code> restarts on every save.", "בזמן פיתוח: <code>uv run uvicorn main:app --reload</code> עושה restart בכל שמירה."),
      H("Background jobs: <code>cmd &</code>, <code>jobs -l</code>, <code>kill %1</code>, <code>wait</code>. <code>pgrep -af name</code> shows pids with full command lines.", "jobs ברקע: <code>cmd &</code>, <code>jobs -l</code>, <code>kill %1</code>, <code>wait</code>. <code>pgrep -af name</code> מראה pids עם שורות הפקודה המלאות."),
      H("Worker count: <code>cat /sys/fs/cgroup/cpu.max</code> inside the container, and <code>WEB_CONCURRENCY</code> in the Deployment's env. Never trust <code>nproc</code> in a Pod.", "מספר workers: <code>cat /sys/fs/cgroup/cpu.max</code> בתוך ה-container, ו-<code>WEB_CONCURRENCY</code> ב-env של ה-Deployment. אף פעם אל תסמוך על <code>nproc</code> בתוך Pod."),
      H("Lint for this bug class: <code>ruff check --select ASYNC</code> flags blocking calls inside <code>async def</code>.", "לינט לסוג הבאג הזה: <code>ruff check --select ASYNC</code> מסמן קריאות חוסמות בתוך <code>async def</code>.")
    ],
    solution: [
      "cat main.py",
      "uv run uvicorn main:app --port 8000 &",
      "curl -s localhost:8000/health",
      "time curl -s localhost:8000/orders/7",
      "curl -s -o /dev/null localhost:8000/orders/7 &",
      "time curl -s localhost:8000/health",
      "curl -s -o /dev/null localhost:8000/orders/8 &",
      "pgrep -af uvicorn",
      (Q) => "sudo py-spy dump --pid " + Q.code.server(8000).pid,
      "wait",
      { answer: "why-loop" },
      "uv add httpx",
      { write: D2 + "/main.py", content: MAIN_NEW },
      "kill %1",
      "uv run uvicorn main:app --port 8000 &",
      "curl -s -o /dev/null localhost:8000/orders/9 &",
      "time curl -s localhost:8000/health",
      "wait",
      { answer: "wsgi" },
      "pkill -f uvicorn",
      "cat gunicorn.conf.py",
      "uv run gunicorn main:app &",
      "curl -s localhost:8000/health",
      "cat /sys/fs/cgroup/cpu.max",
      "nproc",
      "pkill -f gunicorn",
      "uv add uvicorn-worker",
      { write: D2 + "/gunicorn.conf.py", content: GCONF_NEW },
      "uv run gunicorn main:app &",
      "curl -s localhost:8000/health",
      { answer: "why-cpu" }
    ]
  });

  // ======================================================================
  // 3. Retry storm: timeouts, retries, connection pools
  // ======================================================================
  const D3 = "/home/dev/payments-client";
  const CLIENT_OLD = `import json
import time

import requests

PAYMENTS_URL = "http://payments.internal:8080"


def charge(order_id: str, amount_cents: int) -> dict:
    """Charge an order. Called by the checkout handler, once per order."""
    for attempt in range(10):
        try:
            session = requests.Session()
            r = session.post(
                f"{PAYMENTS_URL}/v1/charges",
                json={"order_id": order_id, "amount_cents": amount_cents},
            )
            r.raise_for_status()
            return r.json()
        except:
            continue
    raise RuntimeError(f"charge failed for {order_id}")
`;
  const CLIENT_NEW = `import httpx
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential_jitter

PAYMENTS_URL = "http://payments.internal:8080"

# One client per process: a pool of keep-alive connections, and timeouts on every call.
http = httpx.Client(
    base_url=PAYMENTS_URL,
    timeout=httpx.Timeout(2.0, connect=0.5),
    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),
)


def _retryable(exc: BaseException) -> bool:
    if isinstance(exc, httpx.TransportError):
        return True
    return isinstance(exc, httpx.HTTPStatusError) and exc.response.is_server_error


@retry(
    retry=retry_if_exception(_retryable),
    stop=stop_after_attempt(3),
    wait=wait_exponential_jitter(initial=0.2, max=2.0),
    reraise=True,
)
def charge(order_id: str, amount_cents: int) -> dict:
    """Charge an order. Called by the checkout handler, once per order."""
    r = http.post(
        "/v1/charges",
        json={"order_id": order_id, "amount_cents": amount_cents},
        headers={"Idempotency-Key": f"charge-{order_id}"},
    )
    r.raise_for_status()
    return r.json()
`;
  const TESTS3 = `import httpx
import pytest
import respx

import client

URL = "http://payments.internal:8080/v1/charges"


@respx.mock
def test_charge_returns_receipt():
    respx.post(URL).respond(201, json={"id": "ch_1", "status": "succeeded"})
    assert client.charge("o-1", 1299)["status"] == "succeeded"


def test_client_has_timeouts():
    t = client.http.timeout
    assert t.connect is not None and t.connect <= 1
    assert t.read is not None and t.read <= 5


def test_reuses_one_connection_pool(monkeypatch):
    built = []
    monkeypatch.setattr(httpx, "Client", lambda *a, **k: built.append(1))
    with respx.mock:
        respx.post(URL).respond(201, json={"status": "succeeded"})
        for i in range(3):
            client.charge(f"o-{i}", 100)
    assert built == [], "charge() must reuse the module-level client"


@respx.mock
def test_gives_up_after_three_attempts(no_sleep):
    route = respx.post(URL).respond(503)
    with pytest.raises(httpx.HTTPStatusError):
        client.charge("o-2", 500)
    assert route.call_count == 3


@respx.mock
def test_backoff_grows_with_jitter(no_sleep):
    respx.post(URL).respond(503)
    with pytest.raises(httpx.HTTPStatusError):
        client.charge("o-3", 500)
    assert len(no_sleep) == 2 and 0 < no_sleep[0] <= no_sleep[1] + 0.2 <= 3


@respx.mock
def test_does_not_retry_client_errors(no_sleep):
    route = respx.post(URL).respond(422, json={"error": "card_declined"})
    with pytest.raises(httpx.HTTPStatusError):
        client.charge("o-4", 500)
    assert route.call_count == 1


@respx.mock
def test_sends_one_idempotency_key(no_sleep):
    route = respx.post(URL).mock(side_effect=[httpx.Response(503), httpx.Response(201, json={"status": "succeeded"})])
    client.charge("o-5", 700)
    keys = {c.request.headers.get("Idempotency-Key") for c in route.calls}
    assert len(keys) == 1 and None not in keys
`;
  const CONFTEST3 = `import pytest


@pytest.fixture
def no_sleep(monkeypatch):
    """Record retry delays instead of sleeping (tenacity and time.sleep both end up here)."""
    slept: list[float] = []
    monkeypatch.setattr("time.sleep", slept.append)
    return slept
`;
  const SIM3 = `"""Back-of-the-envelope: what does client.charge() do to payments when payments gets slow?

Scenario: a database failover makes payments answer in 30 s instead of 80 ms, for 2 minutes.
Checkout sends 200 charges/s and has 64 worker threads.
"""
import client

if __name__ == "__main__":
    print(client.__doc__ or "")
`;
  // what the client does, read from client.py
  function cl3(P) {
    const s = code(P, "client.py"), ch = P.fn("client.py", "charge") || { body: "" };
    const httpx = /^import httpx|^from httpx import/m.test(s) && !/\brequests\./.test(s);
    const mc = s.match(/^http\s*(?::\s*[\w.]+\s*)?=\s*httpx\.Client\(([\s\S]*?)\n\)/m) || s.match(/^http\s*(?::\s*[\w.]+\s*)?=\s*httpx\.Client\(([^\n]*)\)/m);
    const args = mc ? mc[1] : "";
    let timeout = null; const tm = args.match(/timeout\s*=\s*(?:httpx\.Timeout\(\s*)?([\d.]+)/); if (tm) timeout = +tm[1];
    const cm = args.match(/connect\s*=\s*([\d.]+)/), connect = cm ? +cm[1] : timeout;
    const perCall = /httpx\.Client\(|requests\.Session\(|httpx\.(get|post|request)\(/.test(s.split("\n").filter(l => /^\s+/.test(l)).join("\n"));
    const pool = httpx && !!mc && !perCall;
    const am = s.match(/stop_after_attempt\(\s*(\d+)\s*\)/) || ch.body.match(/range\(\s*(\d+)\s*\)/) || s.match(/^MAX_ATTEMPTS\s*=\s*(\d+)/m);
    const attempts = am ? +am[1] : 1;
    const jitter = /wait_exponential_jitter|wait_random_exponential|wait_exponential\([^)]*\)\s*\+\s*wait_random|wait_random\([^)]*\)\s*\+\s*wait_exponential/.test(s) || (/time\.sleep\(/.test(s) && /2\s*\*\*/.test(s) && /random\./.test(s));
    const bare = /^\s*except\s*:/m.test(s);
    const only5xx = !bare && /is_server_error|status_code\s*>=\s*500|TransportError|retry_if_exception\(/.test(s);
    const idem = /["']Idempotency-Key["']\s*:\s*[^,}\n]*order_id/.test(s);
    const ok = httpx && /raise_for_status\(\)/.test(s) && /return\s+r\.json\(\)/.test(s);
    return { httpx, named: !!mc, timeout, connect, pool, attempts, jitter, bare, only5xx, idem, ok };
  }
  function tests3(P) {
    const c = cl3(P), f = "tests/test_client.py";
    const T = (name, pass, fail, where) => ({ file: f, name, pass, fail, where: `${f}:${where}` });
    const noHttp = "E       AttributeError: module 'client' has no attribute 'http'";
    return [
      T("test_charge_returns_receipt", c.ok, ["    @respx.mock", "    def test_charge_returns_receipt():", "        respx.post(URL).respond(201, json={\"id\": \"ch_1\", \"status\": \"succeeded\"})", ">       assert client.charge(\"o-1\", 1299)[\"status\"] == \"succeeded\"", c.httpx ? "E       KeyError: 'status'" : "E       RuntimeError: charge failed for o-1"], c.httpx ? "14: KeyError" : "14: RuntimeError"),
      T("test_client_has_timeouts", c.named && c.timeout != null && c.timeout <= 5 && c.connect != null && c.connect <= 1, ["    def test_client_has_timeouts():", ">       t = client.http.timeout", c.named ? (c.timeout == null ? "E       AssertionError: assert (None is not None)" : "E       assert 2.0 <= 1") : noHttp], c.named ? "19: AssertionError" : "18: AttributeError"),
      T("test_reuses_one_connection_pool", c.pool, ["            for i in range(3):", ">               client.charge(f\"o-{i}\", 100)", c.httpx ? "E       AssertionError: charge() must reuse the module-level client" : "E       RuntimeError: charge failed for o-0"], c.httpx ? "29: AssertionError" : "29: RuntimeError"),
      T("test_gives_up_after_three_attempts", c.httpx && c.attempts === 3 && !c.bare, [">       assert route.call_count == 3", `E       assert ${c.attempts} == 3`, "E        +  where " + c.attempts + " = <Route <Method POST> AND <Scheme http> AND <Host payments.internal> AND <Path /v1/charges>>.call_count"], "38: AssertionError"),
      T("test_backoff_grows_with_jitter", c.httpx && c.jitter && c.attempts === 3, [">       assert len(no_sleep) == 2 and 0 < no_sleep[0] <= no_sleep[1] + 0.2 <= 3", c.jitter ? `E       assert ${Math.max(0, c.attempts - 1)} == 2` : "E       assert 0 == 2", "E        +  where " + (c.jitter ? Math.max(0, c.attempts - 1) : 0) + " = len([])"], "46: AssertionError"),
      T("test_does_not_retry_client_errors", c.httpx && c.only5xx && c.attempts >= 1, [">       assert route.call_count == 1", `E       assert ${c.attempts} == 1`], "54: AssertionError"),
      T("test_sends_one_idempotency_key", c.idem && c.httpx, [">       assert len(keys) == 1 and None not in keys", "E       assert None not in {None}"], "62: AssertionError")
    ];
  }
  function sim3(P) {
    const c = cl3(P), out = ["scenario: payments p99 goes from 80 ms to 30 s for 2 minutes (a slow DB failover)", "checkout: 200 charges/s, 64 worker threads", ""];
    const tmo = c.httpx && c.timeout != null ? c.timeout : null, att = c.attempts || 1;
    out.push(`  timeout per attempt ........ ${tmo != null ? `${tmo} s read, ${c.connect} s connect` : "none (waits as long as payments does)"}`);
    out.push(`  attempts per charge ........ ${att}${att > 1 ? (c.jitter ? ", exponential backoff with jitter" : ", no delay between them") : ""}`);
    out.push(`  connections ................ ${c.pool ? "pooled keep-alive (max 50)" : "a new TCP connection for every attempt"}`);
    out.push(`  retries on 4xx ............. ${c.only5xx ? "no" : "yes (a declined card is charged again)"}`);
    out.push(`  idempotency key ............ ${c.idem ? "same key on every attempt" : "none: a retry after a timeout can charge twice"}`, "");
    const hold = tmo == null ? null : att * tmo + (c.jitter ? Math.min(2, 0.2 * (Math.pow(2, att - 1) - 1)) : 0);
    out.push("result:");
    out.push(`  longest one charge can hold a checkout thread: ${hold == null ? "as long as payments takes (30 s and more)" : "about " + hold.toFixed(1) + " s"}`);
    out.push(`  requests in flight to payments: ${c.pool ? "capped at 50 by the pool" : "unbounded (one new connection per attempt)"}`);
    out.push(`  load sent to payments: up to ${200 * att} charges/s (${att}x real traffic)${att > 1 ? (c.jitter ? ", spread out by jitter" : ", in synchronized waves") : ""}`);
    const healthy = tmo != null && tmo <= 5 && att <= 3 && c.jitter && c.pool && c.only5xx && c.idem;
    out.push(healthy ? "  verdict: payments recovers seconds after the failover ends; charges fail fast instead of hanging" : "  verdict: RETRY STORM. When payments recovers, the retry backlog keeps it overloaded (metastable failure)");
    if (healthy) out.push("  (to keep checkout itself answering during those 2 minutes, add a circuit breaker or a bulkhead)");
    return out.join("\n");
  }

  I.labs.push({
    id: "py-retry-storm-lab", topic: "python", level: 3, icon: "🌪", minutes: 35,
    title: H("\"Retry storm\": timeouts, retries with backoff and jitter, connection pools and idempotency in a Python HTTP client", "\"סערת retries\": timeouts, retries עם backoff ו-jitter, connection pools ו-idempotency ב-HTTP client של Python"),
    brief: H(
      "Last night's postmortem: payments had a 2-minute database failover, and checkout stayed down for 40 minutes. The culprit is <code>payments-client</code>, the small library checkout uses to charge orders: no timeout, 10 instant retries, a new connection per attempt, and a bare <code>except</code>. The backend team already wrote the tests for the fixed behaviour (<code>tests/test_client.py</code>); they fail. Make them pass, keep the linter clean, and show with <code>simulate.py</code> that the storm is gone.",
      "ה-postmortem של אתמול בלילה: ל-payments היה failover של מסד נתונים שנמשך 2 דקות, ו-checkout נשאר למטה 40 דקות. האשם הוא <code>payments-client</code>, הספרייה הקטנה ש-checkout משתמש בה כדי לחייב הזמנות: בלי timeout, 10 retries מיידיים, חיבור חדש בכל ניסיון, ו-<code>except</code> ריק. צוות ה-backend כבר כתב את הבדיקות להתנהגות המתוקנת (<code>tests/test_client.py</code>); הן נכשלות. תגרום להן לעבור, תשאיר את ה-linter נקי, ותראה עם <code>simulate.py</code> שהסערה נעלמה."),
    lessons: ["math-retries-timeouts-limits", "pr-idempotency", "python-infra-toolbox"],
    oncall: ["retry-storm-metastable"],
    commands: ["cat client.py / cat tests/test_client.py", "uv run python simulate.py", "uv run pytest -q", "uv run pytest -x -k <name>", "uv run pytest -v", "uv run ruff check / uv run ruff check --fix", "uv add httpx tenacity", "nano client.py"],
    view: [],
    setup(W, E) {
      E.code.project(W, D3, {
        lang: "python",
        files: {
          "client.py": CLIENT_OLD, "simulate.py": SIM3, "tests/test_client.py": TESTS3, "tests/conftest.py": CONFTEST3,
          "pyproject.toml": `[project]\nname = "payments-client"\nversion = "0.4.0"\nrequires-python = ">=3.13"\ndependencies = [\n    "requests>=2.32.3",\n]\n\n[dependency-groups]\ndev = [\n    "pytest>=8.3.5",\n    "respx>=0.22.0",\n    "ruff>=0.11.8",\n]\n`
        },
        tests: tests3,
        scripts: { "simulate.py": (P) => ({ out: sim3(P) }) }
      });
      E.code.uvProject(W, D3);
      E.host(W).cwd = D3;
    },
    tasks: [
      { id: "sim", t: H("Read <code>client.py</code>, then run the storm model: <code>uv run python simulate.py</code>. Note every line that says why checkout died.", "קרא את <code>client.py</code>, ואז הרץ את מודל הסערה: <code>uv run python simulate.py</code>. שים לב לכל שורה שמסבירה למה checkout מת."),
        why: H("Each fault multiplies the others. No timeout: every thread waits as long as payments does (30 s), so 64 threads are gone in a third of a second. Ten instant retries: payments receives 10× the traffic exactly when it is weakest. New connection per attempt: a TCP (and in production TLS) handshake for every try. When payments comes back, the retry backlog keeps it saturated. That is a <b>metastable failure</b>: the trigger is gone, the outage isn't.", "כל תקלה מכפילה את האחרות. בלי timeout: כל thread מחכה כמה ש-payments מחכה (30 שניות), אז 64 threads נגמרים בשליש שנייה. עשרה retries מיידיים: payments מקבל פי 10 תעבורה בדיוק כשהוא הכי חלש. חיבור חדש בכל ניסיון: handshake של TCP (וב-production גם TLS) על כל ניסיון. כש-payments חוזר, הצבר של ה-retries משאיר אותו רווי. זה <b>metastable failure</b>: הטריגר נעלם, ההשבתה לא."),
        hints: [H("<code>uv run</code> syncs the venv and runs the command in it.", "<code>uv run</code> מסנכרן את ה-venv ומריץ בתוכו את הפקודה."), H("<code>cat client.py</code>, then <code>uv run python simulate.py</code>", "<code>cat client.py</code>, ואז <code>uv run python simulate.py</code>")],
        check: (Q) => Q.code.some("py", x => x.ok && /simulate\.py$/.test(x.file)) },
      { id: "red", t: H("Run the team's tests quietly: <code>uv run pytest -q</code>. Then focus on one failure with <code>-x</code> (stop at the first failure) and <code>-k</code> (pick by name), for example <code>uv run pytest -x -k timeouts</code>.", "הרץ את הבדיקות של הצוות בשקט: <code>uv run pytest -q</code>. אחר כך תתמקד בכישלון אחד עם <code>-x</code> (עצור בכישלון הראשון) ו-<code>-k</code> (בחר לפי שם), למשל <code>uv run pytest -x -k timeouts</code>."),
        why: H("The tests are the spec: they mock payments with respx (an httpx mocking library) and check behaviour, not implementation details: a timeout exists, one pool is reused, exactly 3 attempts, growing delays, no retry on 4xx, one idempotency key across retries. <code>-x -k</code> turns a 7-test run into a one-test loop while you work on one property.", "הבדיקות הן ה-spec: הן מדמות את payments עם respx (ספריית mocking ל-httpx) ובודקות התנהגות, לא פרטי מימוש: יש timeout, pool אחד חוזר לשימוש, בדיוק 3 ניסיונות, השהיות שגדלות, אין retry על 4xx, ו-idempotency key אחד לכל ה-retries. <code>-x -k</code> הופך ריצה של 7 בדיקות ללולאה של בדיקה אחת בזמן שאתה עובד על תכונה אחת."),
        hints: [H("pytest runs inside the project's venv through <code>uv run</code>.", "pytest רץ בתוך ה-venv של הפרויקט דרך <code>uv run</code>."), H("<code>uv run pytest -q</code>, then <code>uv run pytest -x -k timeouts</code>", "<code>uv run pytest -q</code>, ואז <code>uv run pytest -x -k timeouts</code>")],
        check: (Q) => Q.code.some("pytest", x => x.failed > 0) && Q.code.some("pytest", x => !!x.k) },
      { id: "ruff", t: H("Run the linter: <code>uv run ruff check</code>. Let it fix what it can safely fix (<code>--fix</code>). What is left for you?", "הרץ את ה-linter: <code>uv run ruff check</code>. תן לו לתקן את מה שהוא יכול לתקן בבטחה (<code>--fix</code>). מה נשאר לך?"),
        why: H("Ruff removed the two unused imports (F401, marked <code>[*]</code> = auto-fixable). It left <b>E722 bare except</b>: that one changes behaviour, so a human decides. A bare <code>except:</code> catches everything, including <code>KeyboardInterrupt</code> and the 4xx \"card declined\" answer, which then gets retried 10 times. You will replace it with real retry rules in a minute.", "Ruff הסיר את שני ה-imports שלא בשימוש (F401, מסומנים <code>[*]</code> = ניתן לתיקון אוטומטי). הוא השאיר את <b>E722 bare except</b>: זה משנה התנהגות, אז אדם מחליט. <code>except:</code> ריק תופס הכל, כולל <code>KeyboardInterrupt</code> ואת תשובת ה-4xx \"הכרטיס נדחה\", שאז נשלחת שוב 10 פעמים. עוד רגע תחליף אותו בחוקי retry אמיתיים."),
        hints: [H("Run it once to see, once with <code>--fix</code>.", "הרץ פעם אחת כדי לראות, ופעם עם <code>--fix</code>."), H("<code>uv run ruff check</code>, then <code>uv run ruff check --fix</code>", "<code>uv run ruff check</code>, ואז <code>uv run ruff check --fix</code>")],
        check: (Q) => Q.code.some("ruff", x => x.fixed > 0) },
      { id: "client", t: H("Rewrite the transport: declare httpx as a real dependency (<code>uv add httpx</code>), create <b>one</b> module-level <code>http = httpx.Client(...)</code> with <code>base_url</code>, a timeout (connect ≤ 1 s, read ≤ 5 s) and pool limits, and make <code>charge()</code> use it. Run <code>uv run pytest -k \"timeouts or pool or receipt\"</code>.", "כתוב מחדש את שכבת התעבורה: הגדר את httpx כתלות אמיתית (<code>uv add httpx</code>), צור <code>http = httpx.Client(...)</code> <b>אחד</b> ברמת המודול עם <code>base_url</code>, timeout (connect עד 1 s, read עד 5 s) ומגבלות pool, וגרום ל-<code>charge()</code> להשתמש בו. הרץ <code>uv run pytest -k \"timeouts or pool or receipt\"</code>."),
        why: H("httpx was importable already (respx pulls it in), but only as someone else's dependency: declare what you import. A module-level client keeps keep-alive connections across calls, so a charge costs one round trip instead of a handshake. The timeout is the most important line in the file: a connect timeout fails fast when the host is gone, a read timeout bounds how long a slow payments can hold your thread. httpx's default is 5 s for everything; requests has <b>no</b> default.", "httpx כבר היה זמין ל-import (respx מושך אותו), אבל רק כתלות של מישהו אחר: מצהירים על מה שעושים לו import. client ברמת המודול שומר חיבורי keep-alive בין קריאות, אז חיוב עולה round trip אחד במקום handshake. ה-timeout הוא השורה הכי חשובה בקובץ: connect timeout נכשל מהר כשהשרת לא קיים, ו-read timeout מגביל כמה זמן payments איטי יכול להחזיק לך thread. ברירת המחדל של httpx היא 5 שניות לכל דבר; ל-requests <b>אין</b> ברירת מחדל."),
        hints: [H("The test reads <code>client.http.timeout</code>, so the name must be <code>http</code>, at module level (no indentation).", "הבדיקה קוראת את <code>client.http.timeout</code>, אז השם חייב להיות <code>http</code>, ברמת המודול (בלי הזחה)."),
          H("<pre>http = httpx.Client(\n    base_url=PAYMENTS_URL,\n    timeout=httpx.Timeout(2.0, connect=0.5),\n    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),\n)</pre>and in <code>charge()</code>: <code>r = http.post(\"/v1/charges\", json=...)</code>, <code>r.raise_for_status()</code>, <code>return r.json()</code>.", "<pre>http = httpx.Client(\n    base_url=PAYMENTS_URL,\n    timeout=httpx.Timeout(2.0, connect=0.5),\n    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20),\n)</pre>ובתוך <code>charge()</code>: <code>r = http.post(\"/v1/charges\", json=...)</code>, <code>r.raise_for_status()</code>, <code>return r.json()</code>.")],
        check: (Q) => Q.code.pyproject(D3).deps.some(d => /^httpx/.test(d)) && Q.code.some("pytest", x => x.results.test_client_has_timeouts && x.results.test_reuses_one_connection_pool && x.results.test_charge_returns_receipt) },
      { id: "retries", t: H("Now the retry policy: at most <b>3 attempts</b>, exponential backoff <b>with jitter</b>, and retry only what is worth retrying (network errors and 5xx, never 4xx). tenacity does it declaratively (<code>uv add tenacity</code>); a hand-written loop is fine too. Run <code>uv run pytest -k \"attempts or jitter or client_errors\"</code>.", "עכשיו מדיניות ה-retry: לכל היותר <b>3 ניסיונות</b>, backoff אקספוננציאלי <b>עם jitter</b>, ו-retry רק על מה ששווה לנסות שוב (שגיאות רשת ו-5xx, אף פעם לא 4xx). tenacity עושה את זה בצורה הצהרתית (<code>uv add tenacity</code>); גם לולאה שכתבת בעצמך בסדר. הרץ <code>uv run pytest -k \"attempts or jitter or client_errors\"</code>."),
        why: H("Three attempts caps the amplification at 3× instead of 10×. Exponential backoff gives the server time to recover; <b>jitter</b> (a random part of each delay) stops thousands of clients that failed at the same second from retrying at the same second. A 4xx means \"your request is wrong\": retrying a declined card only adds load (and, without idempotency, risk).", "שלושה ניסיונות מגבילים את ההגברה לפי 3 במקום פי 10. backoff אקספוננציאלי נותן לשרת זמן להתאושש; <b>jitter</b> (חלק אקראי בכל השהיה) מונע מאלפי clients שנכשלו באותה שנייה לנסות שוב באותה שנייה. 4xx אומר \"הבקשה שלך שגויה\": retry על כרטיס שנדחה רק מוסיף עומס (ובלי idempotency, גם סיכון)."),
        hints: [H("With tenacity: decorate <code>charge</code> with <code>@retry(...)</code> using <code>stop_after_attempt(3)</code>, <code>wait_exponential_jitter(...)</code>, a <code>retry=</code> predicate and <code>reraise=True</code>.", "עם tenacity: עטוף את <code>charge</code> ב-<code>@retry(...)</code> עם <code>stop_after_attempt(3)</code>, <code>wait_exponential_jitter(...)</code>, פרדיקט ב-<code>retry=</code> ו-<code>reraise=True</code>."),
          H("<pre>def _retryable(exc: BaseException) -> bool:\n    if isinstance(exc, httpx.TransportError):\n        return True\n    return isinstance(exc, httpx.HTTPStatusError) and exc.response.is_server_error\n\n@retry(retry=retry_if_exception(_retryable), stop=stop_after_attempt(3),\n       wait=wait_exponential_jitter(initial=0.2, max=2.0), reraise=True)</pre>Then <code>uv add tenacity</code>.", "<pre>def _retryable(exc: BaseException) -> bool:\n    if isinstance(exc, httpx.TransportError):\n        return True\n    return isinstance(exc, httpx.HTTPStatusError) and exc.response.is_server_error\n\n@retry(retry=retry_if_exception(_retryable), stop=stop_after_attempt(3),\n       wait=wait_exponential_jitter(initial=0.2, max=2.0), reraise=True)</pre>ואז <code>uv add tenacity</code>.")],
        check: (Q) => Q.code.some("pytest", x => x.results.test_gives_up_after_three_attempts && x.results.test_backoff_grows_with_jitter && x.results.test_does_not_retry_client_errors) },
      { id: "idem", t: H("A retry after a <b>read timeout</b> is dangerous: maybe payments did charge, and only the answer was lost. Send an <code>Idempotency-Key</code> header derived from the order id, so every attempt for one order carries the same key. Run <code>uv run pytest -k idempotency</code>.", "retry אחרי <b>read timeout</b> מסוכן: אולי payments כן חייב, ורק התשובה הלכה לאיבוד. שלח header של <code>Idempotency-Key</code> שנגזר ממספר ההזמנה, כך שכל ניסיון של אותה הזמנה נושא את אותו מפתח. הרץ <code>uv run pytest -k idempotency</code>."),
        why: H("With the key, payments stores the first result under it and answers any repeat with the same result instead of charging again. That is what makes a POST safe to retry. The key must be stable across attempts: a fresh <code>uuid4()</code> per attempt (or inside a function tenacity re-runs) defeats it.", "עם המפתח, payments שומר את התוצאה הראשונה תחתיו ועונה על כל חזרה עם אותה תוצאה במקום לחייב שוב. זה מה שהופך POST לבטוח ל-retry. המפתח חייב להיות יציב בין ניסיונות: <code>uuid4()</code> חדש בכל ניסיון (או בתוך פונקציה ש-tenacity מריץ שוב) מבטל את כל העניין."),
        hints: [H("Add <code>headers={...}</code> to the <code>http.post(...)</code> call.", "הוסף <code>headers={...}</code> לקריאה ל-<code>http.post(...)</code>."), H("<code>headers={\"Idempotency-Key\": f\"charge-{order_id}\"}</code>", "<code>headers={\"Idempotency-Key\": f\"charge-{order_id}\"}</code>")],
        check: (Q) => Q.code.some("pytest", x => x.results.test_sends_one_idempotency_key) },
      { id: "green", t: H("Close it out: the full suite (<code>uv run pytest</code>), the linter (<code>uv run ruff check</code>), and the storm model again (<code>uv run python simulate.py</code>).", "סגור את זה: כל הבדיקות (<code>uv run pytest</code>), ה-linter (<code>uv run ruff check</code>), ומודל הסערה שוב (<code>uv run python simulate.py</code>)."),
        why: H("Same outage, different ending: a charge holds a thread for about 6.6 s at most instead of forever, payments sees at most 3× the traffic spread out by jitter, there are no double charges, and payments recovers as soon as the failover ends. Those are exactly the four questions to ask about any client in a design review: timeout? retries and their budget? backoff with jitter? idempotent?", "אותה תקלה, סוף אחר: חיוב תופס thread לכל היותר כ-6.6 שניות במקום לנצח, payments רואה לכל היותר פי 3 תעבורה מפוזרת עם jitter, אין חיובים כפולים, ו-payments מתאושש ברגע שה-failover נגמר. אלה בדיוק ארבע השאלות לשאול על כל client ב-design review: timeout? כמה retries ומה התקציב שלהם? backoff עם jitter? idempotent?"),
        hints: [H("Three commands, all through <code>uv run</code>.", "שלוש פקודות, כולן דרך <code>uv run</code>."), H("<code>uv run pytest</code>, <code>uv run ruff check</code>, <code>uv run python simulate.py</code>", "<code>uv run pytest</code>, <code>uv run ruff check</code>, <code>uv run python simulate.py</code>")],
        check: (Q) => { const p = Q.code.last("pytest"); return !!p && p.all && Q.code.after("pytest", x => x.all, "ruff", x => x.clean) && Q.code.some("py", x => x.ok && /simulate\.py$/.test(x.file) && /recovers seconds/.test(x.out || "")); } },
      { id: "jitter", t: H("Decide: why is jitter needed on top of exponential backoff?", "החלט: למה צריך jitter מעבר ל-backoff אקספוננציאלי?"),
        ask: {
          q: H("What does jitter fix?", "מה jitter מתקן?"),
          options: [
            H("It makes each retry faster on average", "הוא גורם לכל retry להיות מהיר יותר בממוצע"),
            H("Clients that failed together retry together: without randomness, every client sleeps 0.2, 0.4, 0.8 s in lockstep and hits the recovering server in synchronized waves (a thundering herd). Jitter spreads those retries over time.", "clients שנכשלו יחד מנסים שוב יחד: בלי אקראיות, כל client ישן 0.2, 0.4, 0.8 שניות באותו קצב ופוגע בשרת שמתאושש בגלים מסונכרנים (thundering herd). jitter מפזר את ה-retries לאורך זמן."),
            H("It is only needed for UDP", "הוא נחוץ רק ב-UDP")
          ], answer: 1,
          why: [H("Full jitter can even make the average delay shorter, but that is a side effect; the goal is to desynchronize clients.", "full jitter יכול אפילו לקצר את ההשהיה הממוצעת, אבל זו תוצאת לוואי; המטרה היא לשבור את הסנכרון בין clients."), null, H("Any protocol with many clients that fail at the same moment needs it: HTTP, gRPC, database reconnects, Kafka consumers.", "כל פרוטוקול שבו הרבה clients נכשלים באותו רגע צריך את זה: HTTP, gRPC, התחברות מחדש ל-DB, Kafka consumers.")],
          explain: H("Right. Failures are correlated (they all started when payments stalled), so deterministic backoff keeps them correlated. Randomness is the cheapest load balancer you will ever deploy.", "נכון. כישלונות הם מתואמים (כולם התחילו כש-payments נתקע), אז backoff דטרמיניסטי משאיר אותם מתואמים. אקראיות היא ה-load balancer הכי זול שתעשה לו deploy אי פעם.")
        },
        hints: [H("Think of 10,000 clients that all failed at 12:00:00.000.", "חשוב על 10,000 clients שכולם נכשלו ב-12:00:00.000.")] },
      { id: "layers", t: H("Decide: checkout's caller (the API gateway) retries 3 times, checkout retries 3 times, payments-client retries 3 times. What is the problem?", "החלט: מי שקורא ל-checkout (ה-API gateway) עושה 3 retries, checkout עושה 3 retries, ו-payments-client עושה 3 retries. מה הבעיה?"),
        ask: {
          q: H("What happens to payments when it gets slow?", "מה קורה ל-payments כשהוא נהיה איטי?"),
          options: [
            H("Nothing: each layer's retries are independent", "כלום: ה-retries של כל שכבה בלתי תלויים"),
            H("Retries multiply: 3 × 3 × 3 = 27 attempts per user click. Retry at one layer only (usually the one closest to the failure), and cap retries with a budget (e.g. at most 10% extra traffic) so they shrink when everything fails.", "retries מוכפלים: 3 × 3 × 3 = 27 ניסיונות על כל לחיצה של משתמש. עושים retry רק בשכבה אחת (בדרך כלל הקרובה ביותר לתקלה), ומגבילים retries בתקציב (למשל לכל היותר 10% תעבורה נוספת) כדי שיצטמצמו כשהכל נכשל."),
            H("The gateway's retries are free because they are on another server", "ה-retries של ה-gateway בחינם כי הם על שרת אחר")
          ], answer: 1,
          why: [H("They are anything but independent: every outer attempt triggers a full set of inner attempts.", "הם ממש לא בלתי תלויים: כל ניסיון חיצוני מפעיל סט מלא של ניסיונות פנימיים."), null, H("Every attempt ends up as load on payments, wherever it was started.", "כל ניסיון נגמר כעומס על payments, לא משנה איפה הוא התחיל.")],
          explain: H("Right. Retry amplification is exponential in depth. Envoy and gRPC have retry budgets for this reason, and circuit breakers stop the calls entirely when the error rate says the dependency is down.", "נכון. ההגברה של retries היא אקספוננציאלית בעומק. בגלל זה ל-Envoy ול-gRPC יש retry budgets, ו-circuit breakers עוצרים את הקריאות לגמרי כשאחוז השגיאות אומר שהתלות למטה.")
        },
        hints: [H("Multiply the attempts per layer.", "תכפיל את מספר הניסיונות בכל שכבה.")] }
    ],
    debrief: H(
      "You turned a client that amplifies outages into one that absorbs them. The four properties: a <b>timeout</b> on every call (connect and read), <b>one pooled client</b> per process instead of a handshake per request, a <b>bounded retry policy</b> (3 attempts, exponential backoff with jitter, only for transport errors and 5xx), and an <b>idempotency key</b> so a retried POST can't charge twice. You also used the everyday Python loop of a senior engineer: <code>uv run pytest -x -k</code> on a failing spec, <code>ruff check --fix</code> for the mechanical parts, and a quick model to show the effect before production does.",
      "הפכת client שמגביר תקלות ל-client שסופג אותן. ארבע התכונות: <b>timeout</b> על כל קריאה (connect ו-read), <b>client אחד עם pool</b> לכל תהליך במקום handshake לכל בקשה, <b>מדיניות retry מוגבלת</b> (3 ניסיונות, backoff אקספוננציאלי עם jitter, רק על שגיאות תעבורה ו-5xx), ו-<b>idempotency key</b> כדי ש-POST שנשלח שוב לא יחייב פעמיים. השתמשת גם בלולאת העבודה היומיומית של מהנדס Python ותיק: <code>uv run pytest -x -k</code> על spec שנכשל, <code>ruff check --fix</code> לחלקים המכניים, ומודל מהיר כדי להראות את ההשפעה לפני ש-production יראה אותה."),
    followups: [
      { level: 1, q: H("What is the difference between a connect timeout and a read timeout?", "מה ההבדל בין connect timeout ל-read timeout?"), a: H("Connect timeout bounds the TCP (and TLS) handshake: it should be short (hundreds of ms in a datacenter), because a host that doesn't answer SYN is down. Read timeout bounds the wait for bytes after the request is sent: it follows the dependency's real latency (p99.9 plus margin). Neither bounds the whole call: for that you need a total deadline (asyncio.timeout, or a deadline passed down).", "connect timeout מגביל את ה-handshake של TCP (ו-TLS): הוא צריך להיות קצר (מאות ms בתוך datacenter), כי שרת שלא עונה ל-SYN הוא למטה. read timeout מגביל את ההמתנה לבייטים אחרי שהבקשה נשלחה: הוא נגזר מה-latency האמיתי של התלות (p99.9 ועוד מרווח). אף אחד מהם לא מגביל את כל הקריאה: בשביל זה צריך deadline כולל (asyncio.timeout, או deadline שמועבר הלאה).") },
      { level: 2, q: H("Which HTTP calls are safe to retry?", "על אילו קריאות HTTP בטוח לעשות retry?"), a: H("Idempotent methods (GET, PUT, DELETE, HEAD) on transport errors, 502/503/504 and 429 (honouring Retry-After). A POST only with an idempotency key the server deduplicates on. Never retry a 4xx other than 408/429: the request itself is wrong. And a timeout is the dangerous case: the server may have done the work.", "מתודות idempotent (GET, PUT, DELETE, HEAD) על שגיאות תעבורה, 502/503/504 ו-429 (תוך כיבוד Retry-After). POST רק עם idempotency key שהשרת מסנן לפיו כפילויות. אף פעם לא retry על 4xx חוץ מ-408/429: הבקשה עצמה שגויה. ו-timeout הוא המקרה המסוכן: יכול להיות שהשרת כבר עשה את העבודה.") },
      { level: 3, q: H("How do you choose the timeout value?", "איך בוחרים את ערך ה-timeout?"), a: H("From the dependency's measured latency (p99.9 plus margin), then check it fits the caller's budget: the sum of attempts × timeout + backoff must be below the upstream timeout, or your retries run after your caller gave up (wasted work). Propagate deadlines (gRPC does it natively; for HTTP pass a header) so every hop knows how much time is left.", "מה-latency שנמדד לתלות (p99.9 ועוד מרווח), ואז בודקים שזה נכנס בתקציב של מי שקורא לך: הסכום של ניסיונות × timeout + backoff חייב להיות קטן מה-timeout של הקורא, אחרת ה-retries שלך רצים אחרי שהקורא כבר ויתר (עבודה מבוזבזת). מעבירים deadlines הלאה (gRPC עושה את זה מובנה; ב-HTTP מעבירים header) כדי שכל hop ידע כמה זמן נשאר.") },
      { level: 4, q: H("Design the platform defaults so no team can ship this client again.", "תכנן את ברירות המחדל של הפלטפורמה כך שאף צוות לא יוכל לשחרר את ה-client הזה שוב."), a: H("A shared, blessed HTTP client wrapper (timeouts required, pooled, retries off by default and only via a policy object with budget, jitter and idempotency-key support), metrics per dependency (latency, attempts, retry ratio) out of the box, and a lint rule that flags raw <code>requests</code>/<code>httpx</code> calls without <code>timeout=</code> in CI. In the mesh: retry budgets and outlier detection in Envoy, circuit breaking per upstream, and load shedding (adaptive concurrency) at servers. Chaos tests that inject latency into a dependency in staging prove it.", "wrapper משותף ומאושר ל-HTTP client (timeouts חובה, עם pool, retries כבויים כברירת מחדל ורק דרך אובייקט מדיניות עם תקציב, jitter ותמיכה ב-idempotency key), metrics לכל תלות (latency, ניסיונות, יחס retries) מהקופסה, וחוק lint ב-CI שמסמן קריאות <code>requests</code>/<code>httpx</code> ישירות בלי <code>timeout=</code>. ב-mesh: retry budgets ו-outlier detection ב-Envoy, circuit breaking לכל upstream, ו-load shedding (adaptive concurrency) בשרתים. בדיקות chaos שמזריקות latency לתלות ב-staging מוכיחות שזה עובד.") }
    ],
    tips: [
      H("The edit-test loop: <code>uv run pytest -x -k name</code>. Add <code>--lf</code> to rerun only the last failures, <code>-q</code> for one line per file.", "לולאת עריכה ובדיקה: <code>uv run pytest -x -k name</code>. הוסף <code>--lf</code> כדי להריץ רק את הכישלונות האחרונים, <code>-q</code> לשורה אחת לקובץ."),
      H("<code>alias pt='uv run pytest -x -q'</code> and <code>alias rf='uv run ruff check --fix'</code> save hundreds of keystrokes a day.", "שני aliases שחוסכים מאות הקשות ביום: <code>alias pt='uv run pytest -x -q'</code> ו-<code>alias rf='uv run ruff check --fix'</code>."),
      H("<code>ruff check --fix</code> only applies safe fixes; <code>ruff check --select ASYNC,BLE,S113</code> adds rules for blocking calls, blind excepts and requests without a timeout.", "הדגל <code>--fix</code> של ruff מחיל רק תיקונים בטוחים. כדי להוסיף חוקים לקריאות חוסמות, ל-except עיוור ול-requests בלי timeout: <code>ruff check --select ASYNC,BLE,S113</code>."),
      H("Every outbound call needs <code>timeout=</code>. <code>grep -rn \"requests\\.\\(get\\|post\\)\" --include=*.py . | grep -v timeout</code> finds the ones that don't.", "כל קריאה החוצה צריכה <code>timeout=</code>. <code>grep -rn \"requests\\.\\(get\\|post\\)\" --include=*.py . | grep -v timeout</code> מוצא את אלה שאין להן."),
      H("tenacity's <code>wait_exponential_jitter(initial, max)</code> and <code>stop_after_attempt(n)</code> read like the policy in the design doc. Keep <code>reraise=True</code> so callers see the real exception.", "ב-tenacity, <code>wait_exponential_jitter(initial, max)</code> ו-<code>stop_after_attempt(n)</code> נקראים כמו המדיניות שבמסמך התכנון. השאר <code>reraise=True</code> כדי שמי שקורא יראה את ה-exception האמיתי.")
    ],
    solution: [
      "cat client.py",
      "uv run python simulate.py",
      "uv run pytest -q",
      "uv run pytest -x -k timeouts",
      "uv run ruff check",
      "uv run ruff check --fix",
      "uv add httpx tenacity",
      { write: D3 + "/client.py", content: CLIENT_NEW },
      "uv run pytest -k \"timeouts or pool or receipt\"",
      "uv run pytest -k \"attempts or jitter or client_errors\"",
      "uv run pytest -k idempotency",
      "uv run pytest",
      "uv run ruff check",
      "uv run python simulate.py",
      { answer: "jitter" },
      { answer: "layers" }
    ]
  });

  // ======================================================================
  // 4. First Go service
  // ======================================================================
  const D4 = "/home/dev/inventory";
  const MAIN4 = `package main

import (
    "encoding/json"
    "fmt"
    "log"
    "net/http"
    "os"
)

type Item struct {
    ID    string \`json:"id"\`
    Name  string \`json:"name"\`
    Stock int    \`json:"stock"\`
}

func healthz(w http.ResponseWriter, r *http.Request){
    fmt.Fprintln(w, "ok")
}

func itemHandler(w http.ResponseWriter, r *http.Request){
    id := r.PathValue("id")
    item := Item{ID: id, Name: "widget-" + id, Stock: 12}
    json.NewEncoder(w).Encode(item)
}

func main() {
    addr := os.Getenv("ADDR")
    if addr == "" {
        addr = ":8080"
    }
    mux := http.NewServeMux()
    mux.HandleFunc("GET /healthz", healthz)
    mux.HandleFunc("GET /items/{id}", itemHandler)
    fmt.Printf("listening on %d\\n", addr)
    log.Fatal(http.ListenAndServe(addr, mux))
}
`;
  const TEST4 = `package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHealthz(t *testing.T) {
	rec := httptest.NewRecorder()
	healthz(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
}

func TestGetItem(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/items/42", nil)
	req.SetPathValue("id", "42")
	rec := httptest.NewRecorder()
	itemHandler(rec, req)
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q, want %q", got, "application/json")
	}
	if !strings.Contains(rec.Body.String(), \`"id":"42"\`) {
		t.Errorf("body = %s, want it to contain the id", rec.Body.String())
	}
}
`;
  const json4 = (P) => { const fn = P.fn("main.go", "itemHandler"); return !!fn && /Header\(\)\.Set\(\s*"Content-Type"\s*,\s*"application\/json/.test(fn.body) && fn.body.indexOf("Header().Set") < fn.body.indexOf("Encode("); };
  const printfBad = (P) => /Printf\("listening on %d/.test(code(P, "main.go"));

  I.labs.push({
    id: "go-first-service-lab", topic: "go", level: 1, icon: "🐹", minutes: 25,
    title: H("Your first Go service: go mod, gofmt, go vet, go test, a static build and curl", "שירות ה-Go הראשון שלך: go mod, gofmt, go vet, go test, build סטטי ו-curl"),
    brief: H(
      "The backend team wrote a tiny <code>inventory</code> HTTP service in Go and asked you to \"get it production-ready\" before it joins the platform: a proper module, formatted code, no vet warnings, green tests, and a static Linux binary that runs in a <code>distroless</code> image. You are in <code>~/inventory</code>. There is a <code>main.go</code> and a <code>main_test.go</code>, and nothing else.",
      "צוות ה-backend כתב שירות HTTP קטנטן ב-Go בשם <code>inventory</code> וביקש ממך \"להכין אותו ל-production\" לפני שהוא מצטרף לפלטפורמה: module מסודר, קוד מפורמט, בלי אזהרות vet, בדיקות ירוקות, ובינארי Linux סטטי שרץ ב-image של <code>distroless</code>. אתה בתיקייה <code>~/inventory</code>. יש בה <code>main.go</code> ו-<code>main_test.go</code>, ותו לא."),
    lessons: ["lang-go-hands-on", "go-platform-toolbox", "go-http-server-internals"],
    commands: ["go version", "go mod init example.com/inventory", "gofmt -l . / gofmt -d main.go / gofmt -w .", "go vet ./...", "go test ./... / go test -v ./... / go test -count=1 ./...", "nano main.go", "CGO_ENABLED=0 go build -o bin/inventory .", "file bin/inventory / ldd bin/inventory", "./bin/inventory &", "curl -i localhost:8080/items/42", "kill %1"],
    view: [],
    setup(W, E) {
      E.code.project(W, D4, {
        lang: "go",
        files: { "main.go": MAIN4, "main_test.go": TEST4 },
        vet: (P) => printfBad(P) ? [{ file: "main.go", line: P.line("main.go", /Printf\("listening on %d/), col: (P.src("main.go").split("\n")[P.line("main.go", /Printf\("listening on %d/) - 1] || "").indexOf("fmt.Printf") + 1, msg: "fmt.Printf format %d has arg addr of wrong type string", test: true }] : [],
        tests: (P) => [
          { name: "TestHealthz", pass: true, ms: 0 },
          { name: "TestGetItem", pass: json4(P), ms: 0, log: [`main_test.go:23: Content-Type = "text/plain; charset=utf-8", want "application/json"`] }
        ],
        ports: (P, env) => [+(String(env.ADDR || ":8080").split(":").pop()) || 8080],
        plainLog: true,
        startLog: (P, env) => [printfBad(P) ? `listening on %!d(string=${env.ADDR || ":8080"})` : `listening on ${env.ADDR || ":8080"}`],
        app: (P) => { const ok = json4(P); return (req) => {
          const m = req.path.match(/^\/items\/([^/?]+)$/);
          if (req.path === "/healthz") return req.method === "GET" ? { status: 200, body: "ok\n", ms: 1 } : { status: 405, body: "Method Not Allowed\n", ms: 1, headers: { allow: "GET, HEAD" } };
          if (m) return req.method === "GET" ? { status: 200, body: `{"id":"${m[1]}","name":"widget-${m[1]}","stock":12}\n`, ms: 1, headers: { "content-type": ok ? "application/json" : "text/plain; charset=utf-8" } } : { status: 405, body: "Method Not Allowed\n", ms: 1, headers: { allow: "GET, HEAD" } };
          return { status: 404, body: "404 page not found\n", ms: 1, headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" } };
        }; }
      });
      E.host(W).cwd = D4;
    },
    tasks: [
      { id: "mod", t: H("Every Go program lives in a module. Try <code>go test ./...</code> first and read the error, then create the module: <code>go mod init example.com/inventory</code>. Look at the new <code>go.mod</code>.", "כל תוכנית Go חיה בתוך module. נסה קודם <code>go test ./...</code> וקרא את השגיאה, ואז צור את ה-module: <code>go mod init example.com/inventory</code>. תסתכל על ה-<code>go.mod</code> החדש."),
        why: H("<code>go.mod</code> names the module (the import path prefix of every package in it) and the minimum Go version (<code>go 1.25.4</code>). Dependencies will be added under <code>require</code>, and their hashes go to <code>go.sum</code>. Commit both. Without a module the go command refuses to build anything outside GOPATH.", "<code>go.mod</code> נותן שם ל-module (התחילית של ה-import path של כל package בתוכו) ואת גרסת ה-Go המינימלית (<code>go 1.25.4</code>). תלויות יתווספו תחת <code>require</code>, וה-hashes שלהן נכנסים ל-<code>go.sum</code>. עושים commit לשניהם. בלי module פקודת go מסרבת לבנות משהו מחוץ ל-GOPATH."),
        hints: [H("The module path is usually the repo URL, for example <code>github.com/acme/inventory</code>. Any path works here.", "ה-module path הוא בדרך כלל ה-URL של ה-repo, למשל <code>github.com/acme/inventory</code>. כאן כל נתיב יעבוד."), H("<code>go mod init example.com/inventory</code>, then <code>cat go.mod</code>", "<code>go mod init example.com/inventory</code>, ואז <code>cat go.mod</code>")],
        check: (Q) => /^module\s+\S+/m.test(Q.file(D4 + "/go.mod") || "") },
      { id: "fmt", t: H("Go has exactly one code style, and <code>gofmt</code> enforces it. List the files that aren't formatted (<code>gofmt -l .</code>), look at the diff (<code>gofmt -d main.go</code>), then rewrite them (<code>gofmt -w .</code>).", "ל-Go יש סגנון קוד אחד בדיוק, ו-<code>gofmt</code> אוכף אותו. הצג את הקבצים שלא מפורמטים (<code>gofmt -l .</code>), תסתכל על ה-diff (<code>gofmt -d main.go</code>), ואז תשכתב אותם (<code>gofmt -w .</code>)."),
        why: H("Tabs for indentation, a space before <code>{</code>, aligned struct fields. Nobody argues about style in Go reviews because the tool decides. In CI, <code>test -z \"$(gofmt -l .)\"</code> fails the build on unformatted code; most editors run gofmt (or goimports) on save.", "Tabs להזחה, רווח לפני <code>{</code>, שדות struct מיושרים. אף אחד לא מתווכח על סגנון ב-review של Go, כי הכלי מחליט. ב-CI, <code>test -z \"$(gofmt -l .)\"</code> מכשיל את ה-build על קוד לא מפורמט; רוב העורכים מריצים gofmt (או goimports) בשמירה."),
        hints: [H("<code>-l</code> lists, <code>-d</code> shows the diff, <code>-w</code> writes the result back.", "<code>-l</code> מציג רשימה, <code>-d</code> מראה diff, <code>-w</code> כותב את התוצאה חזרה לקובץ."), H("<code>gofmt -l .</code>, <code>gofmt -d main.go</code>, <code>gofmt -w .</code>", "<code>gofmt -l .</code>, <code>gofmt -d main.go</code>, <code>gofmt -w .</code>")],
        check: (Q) => Q.code.fmtOk(D4 + "/main.go") && Q.code.some("gofmt", x => x.l) },
      { id: "vet", t: H("Run <code>go vet ./...</code>. It compiles, so what is wrong? Fix the line in <code>main.go</code> and run vet again until it prints nothing.", "הרץ <code>go vet ./...</code>. זה מתקמפל, אז מה לא בסדר? תקן את השורה ב-<code>main.go</code> והרץ vet שוב עד שהוא לא מדפיס כלום."),
        why: H("<code>%d</code> is for integers and <code>addr</code> is a string: at runtime Go would print <code>listening on %!d(string=:8080)</code>. vet runs static checks for bugs that compile: Printf verbs, copied mutexes, unreachable code, struct tags. <code>go test</code> runs the most important vet checks automatically, so this would have failed your tests too.", "<code>%d</code> נועד למספרים שלמים ו-<code>addr</code> הוא string: בזמן ריצה Go היה מדפיס <code>listening on %!d(string=:8080)</code>. vet מריץ בדיקות סטטיות לבאגים שמתקמפלים: verbs של Printf, mutexes מועתקים, קוד שאי אפשר להגיע אליו, struct tags. <code>go test</code> מריץ את בדיקות ה-vet החשובות אוטומטית, אז גם הבדיקות שלך היו נכשלות על זה."),
        hints: [H("Strings are printed with <code>%s</code> (or <code>%q</code> for a quoted string, <code>%v</code> for anything).", "strings מודפסים עם <code>%s</code> (או <code>%q</code> ל-string עם מרכאות, <code>%v</code> לכל דבר)."), H("Change <code>fmt.Printf(\"listening on %d\\n\", addr)</code> to <code>fmt.Printf(\"listening on %s\\n\", addr)</code>, then <code>go vet ./...</code>", "שנה את <code>fmt.Printf(\"listening on %d\\n\", addr)</code> ל-<code>fmt.Printf(\"listening on %s\\n\", addr)</code>, ואז <code>go vet ./...</code>")],
        check: (Q) => Q.code.some("govet", x => !x.clean) && Q.code.after("govet", x => !x.clean, "govet", x => x.clean) },
      { id: "test", t: H("Run the tests: <code>go test ./...</code>. One fails. Read its message, fix <code>itemHandler</code> in <code>main.go</code>, and run them again with <code>-v</code> to see each test.", "הרץ את הבדיקות: <code>go test ./...</code>. אחת נכשלת. קרא את ההודעה שלה, תקן את <code>itemHandler</code> ב-<code>main.go</code>, והרץ אותן שוב עם <code>-v</code> כדי לראות כל בדיקה."),
        why: H("When a handler doesn't set <code>Content-Type</code>, net/http sniffs the first bytes and guesses <code>text/plain; charset=utf-8</code> for JSON. Clients that check the header, and browsers with <code>X-Content-Type-Options: nosniff</code>, then mishandle it. Set headers <b>before</b> the first <code>Write</code>: after the body starts, header changes are silently ignored.", "כש-handler לא מגדיר <code>Content-Type</code>, net/http מרחרח את הבייטים הראשונים ומנחש <code>text/plain; charset=utf-8</code> בשביל JSON. clients שבודקים את ה-header, ודפדפנים עם <code>X-Content-Type-Options: nosniff</code>, יטפלו בזה לא נכון. מגדירים headers <b>לפני</b> ה-<code>Write</code> הראשון: אחרי שה-body התחיל, שינויים ב-headers נבלעים בשקט."),
        hints: [H("Add one line at the start of <code>itemHandler</code>, before <code>Encode</code>.", "הוסף שורה אחת בתחילת <code>itemHandler</code>, לפני <code>Encode</code>."), H("<code>w.Header().Set(\"Content-Type\", \"application/json\")</code>, then <code>go test -v ./...</code>", "<code>w.Header().Set(\"Content-Type\", \"application/json\")</code>, ואז <code>go test -v ./...</code>")],
        check: (Q) => Q.code.some("gotest", x => x.results && x.results.TestGetItem === false) && Q.code.some("gotest", x => x.all && !x.cached) },
      { id: "cache", t: H("Run <code>go test ./...</code> twice in a row. What does the second run print instead of a time? Then force a real run with <code>-count=1</code>.", "הרץ <code>go test ./...</code> פעמיים ברצף. מה הריצה השנייה מדפיסה במקום זמן? אחר כך תכריח ריצה אמיתית עם <code>-count=1</code>."),
        why: H("<code>(cached)</code>: Go hashes the test binary inputs (sources, flags, env, files the test read) and replays the last result if nothing changed. Great for big repos, but a test that talks to the network or the clock can hide a flake. <code>-count=1</code> is the idiomatic \"don't use the cache\"; <code>go clean -testcache</code> wipes it.", "<code>(cached)</code>: Go עושה hash לקלט של בינארי הבדיקות (קוד, דגלים, env, קבצים שהבדיקה קראה) ומחזיר את התוצאה האחרונה אם שום דבר לא השתנה. מעולה ל-repos גדולים, אבל בדיקה שמדברת עם הרשת או עם השעון יכולה להסתיר flake. <code>-count=1</code> זו הדרך המקובלת להגיד \"בלי cache\"; <code>go clean -testcache</code> מוחק אותו."),
        hints: [H("Same command twice, then the same with one more flag.", "אותה פקודה פעמיים, ואז אותה עם עוד דגל אחד."), H("<code>go test ./...</code>, <code>go test ./...</code>, <code>go test -count=1 ./...</code>", "<code>go test ./...</code>, <code>go test ./...</code>, <code>go test -count=1 ./...</code>")],
        check: (Q) => Q.code.some("gotest", x => x.cached) && Q.code.after("gotest", x => x.cached, "gotest", x => x.count === "1" && x.pass) },
      { id: "build", t: H("Build a static Linux binary for a <code>distroless/static</code> image: <code>CGO_ENABLED=0 go build -o bin/inventory .</code>. Check it with <code>file bin/inventory</code> and <code>ldd bin/inventory</code>. (Build once without <code>CGO_ENABLED=0</code> to compare.)", "בנה בינארי Linux סטטי בשביל image של <code>distroless/static</code>: <code>CGO_ENABLED=0 go build -o bin/inventory .</code>. בדוק אותו עם <code>file bin/inventory</code> ו-<code>ldd bin/inventory</code>. (תבנה פעם אחת בלי <code>CGO_ENABLED=0</code> כדי להשוות.)"),
        why: H("<code>statically linked</code> and <code>not a dynamic executable</code>: the binary carries everything it needs, so it runs on <code>scratch</code>, <code>distroless/static</code> or Alpine (musl). With cgo on (the default when a C compiler exists), <code>net</code> and <code>os/user</code> link against glibc and the binary needs <code>/lib64/ld-linux-x86-64.so.2</code>, which those images don't have: the classic \"exec format error\" or \"no such file or directory\" on a file that exists. <code>-ldflags=\"-s -w\"</code> strips symbols for a smaller file.", "<code>statically linked</code> ו-<code>not a dynamic executable</code>: הבינארי נושא את כל מה שהוא צריך, ולכן הוא רץ על <code>scratch</code>, <code>distroless/static</code> או Alpine (musl). כש-cgo פעיל (ברירת המחדל כשיש קומפיילר C), <code>net</code> ו-<code>os/user</code> מקושרים ל-glibc והבינארי צריך את <code>/lib64/ld-linux-x86-64.so.2</code>, שאין ב-images האלה: ה-\"exec format error\" או ה-\"no such file or directory\" הקלאסי על קובץ שקיים. <code>-ldflags=\"-s -w\"</code> מסיר סימבולים לקובץ קטן יותר."),
        hints: [H("The variable goes before the command, for that command only: <code>VAR=value cmd</code>.", "המשתנה בא לפני הפקודה, רק בשבילה: <code>VAR=value cmd</code>."), H("<code>CGO_ENABLED=0 go build -o bin/inventory .</code>, then <code>file bin/inventory</code> and <code>ldd bin/inventory</code>", "<code>CGO_ENABLED=0 go build -o bin/inventory .</code>, ואז <code>file bin/inventory</code> ו-<code>ldd bin/inventory</code>")],
        check: (Q) => { const b = Q.code.bin(D4 + "/bin/inventory"); return !!b && !b.cgo && Q.ran(/^(file|ldd)\s+\S*bin\/inventory/); } },
      { id: "run", t: H("Run the binary in the background (<code>./bin/inventory &</code>) and call it: <code>curl -i localhost:8080/items/42</code>. Try a wrong method (<code>curl -i -X POST localhost:8080/items/42</code>) and a wrong path too. Stop it with <code>kill %1</code>.", "הרץ את הבינארי ברקע (<code>./bin/inventory &</code>) ותקרא לו: <code>curl -i localhost:8080/items/42</code>. נסה גם method לא נכון (<code>curl -i -X POST localhost:8080/items/42</code>) ונתיב לא נכון. עצור אותו עם <code>kill %1</code>."),
        why: H("Since Go 1.22 the standard <code>ServeMux</code> understands methods and wildcards: <code>\"GET /items/{id}\"</code> and <code>r.PathValue(\"id\")</code>. A POST gets <code>405 Method Not Allowed</code> with an <code>Allow</code> header, an unknown path a <code>404</code>. For most services you no longer need a router library.", "מאז Go 1.22 ה-<code>ServeMux</code> הסטנדרטי מבין methods ו-wildcards: <code>\"GET /items/{id}\"</code> ו-<code>r.PathValue(\"id\")</code>. POST מקבל <code>405 Method Not Allowed</code> עם header של <code>Allow</code>, ונתיב לא מוכר מקבל <code>404</code>. ברוב השירותים כבר לא צריך ספריית router."),
        hints: [H("<code>-i</code> shows the response headers: look for <code>content-type</code>.", "<code>-i</code> מראה את ה-headers של התשובה: חפש את <code>content-type</code>."), H("<code>./bin/inventory &</code>, <code>curl -i localhost:8080/items/42</code>, <code>curl -i -X POST localhost:8080/items/42</code>, <code>kill %1</code>", "<code>./bin/inventory &</code>, <code>curl -i localhost:8080/items/42</code>, <code>curl -i -X POST localhost:8080/items/42</code>, <code>kill %1</code>")],
        check: (Q) => Q.code.some("curl", x => /^\/items\/\w+/.test(x.path) && x.status === 200) && Q.code.some("curl", x => x.status === 405 || x.status === 404) && Q.code.some("kill", x => x.proc === "go") },
      { id: "cgo", t: H("Decide: the image is <code>gcr.io/distroless/static-debian12</code>. A teammate builds with plain <code>go build</code> on their Ubuntu laptop and the container dies at start with <code>exec /app: no such file or directory</code>. Why?", "החלט: ה-image הוא <code>gcr.io/distroless/static-debian12</code>. חבר צוות בונה עם <code>go build</code> רגיל על הלפטופ שלו עם Ubuntu, וה-container מת בעלייה עם <code>exec /app: no such file or directory</code>. למה?"),
        ask: {
          q: H("What is missing?", "מה חסר?"),
          options: [
            H("The file was not copied into the image", "הקובץ לא הועתק ל-image"),
            H("cgo was on, so the binary is dynamically linked: \"no such file\" refers to the ELF interpreter <code>/lib64/ld-linux-x86-64.so.2</code>, which a static image doesn't have. Build with <code>CGO_ENABLED=0</code> (or use <code>distroless/base</code>, which has glibc).", "cgo היה פעיל, ולכן הבינארי מקושר דינמית: ה-\"no such file\" מתייחס ל-ELF interpreter <code>/lib64/ld-linux-x86-64.so.2</code>, שאין ב-image סטטי. בונים עם <code>CGO_ENABLED=0</code> (או משתמשים ב-<code>distroless/base</code>, שיש בו glibc)."),
            H("Go binaries need the Go runtime installed in the image", "בינאריים של Go צריכים runtime של Go מותקן ב-image")
          ], answer: 1,
          why: [H("Then the message would name a different path, and <code>docker run --entrypoint ls</code> (on a non-distroless debug image) would show it missing. Here the file exists.", "אז ההודעה הייתה מציינת נתיב אחר, ו-<code>docker run --entrypoint ls</code> (על image לדיבאג שאינו distroless) היה מראה שהוא חסר. כאן הקובץ קיים."), null, H("The Go runtime is compiled into every binary; there is nothing to install.", "ה-runtime של Go מקומפל לתוך כל בינארי; אין מה להתקין.")],
          explain: H("Right. The kernel loads a dynamic ELF by first opening its interpreter; when that is missing, <code>execve</code> returns ENOENT and the message blames the binary. <code>file</code> and <code>ldd</code> on the build output catch it in CI.", "נכון. ה-kernel טוען ELF דינמי כשהוא פותח קודם את ה-interpreter שלו; כשהוא חסר, <code>execve</code> מחזיר ENOENT וההודעה מאשימה את הבינארי. <code>file</code> ו-<code>ldd</code> על תוצר ה-build תופסים את זה ב-CI.")
        },
        hints: [H("Compare what <code>file</code> printed for the two builds.", "השווה מה <code>file</code> הדפיס לשני ה-builds.")] }
    ],
    debrief: H(
      "You took a Go service through the standard toolchain loop: <code>go mod init</code> for the module, <code>gofmt</code> for the one true style, <code>go vet</code> for bugs that compile, <code>go test</code> (with its cache and <code>-count=1</code>), and <code>CGO_ENABLED=0 go build</code> for a static binary you verified with <code>file</code> and <code>ldd</code>. You also met Go 1.22+ routing (<code>GET /items/{id}</code>, <code>r.PathValue</code>) and the rule to set headers before writing the body.",
      "העברת שירות Go דרך לולאת הכלים הסטנדרטית: <code>go mod init</code> ל-module, <code>gofmt</code> לסגנון האחד והיחיד, <code>go vet</code> לבאגים שמתקמפלים, <code>go test</code> (עם ה-cache שלו ו-<code>-count=1</code>), ו-<code>CGO_ENABLED=0 go build</code> לבינארי סטטי שבדקת עם <code>file</code> ו-<code>ldd</code>. פגשת גם את ה-routing של Go 1.22 ומעלה (<code>GET /items/{id}</code>, <code>r.PathValue</code>) ואת הכלל להגדיר headers לפני כתיבת ה-body."),
    followups: [
      { level: 1, q: H("What are go.mod and go.sum for?", "בשביל מה go.mod ו-go.sum?"), a: H("go.mod declares the module path, the minimum Go version (and optionally a toolchain) and the required module versions; Go uses minimal version selection, so builds are reproducible without a separate lock. go.sum holds the cryptographic hashes of each module version (checked against the public checksum database, sum.golang.org), so a tampered download fails. Commit both.", "go.mod מצהיר על ה-module path, על גרסת ה-Go המינימלית (ואופציונלית toolchain) ועל גרסאות ה-modules הנדרשות; Go משתמש ב-minimal version selection, ולכן builds ניתנים לשחזור בלי lock נפרד. go.sum מחזיק את ה-hashes הקריפטוגרפיים של כל גרסת module (נבדקים מול מאגר ה-checksums הציבורי, sum.golang.org), כך שהורדה מזויפת נכשלת. עושים commit לשניהם.") },
      { level: 2, q: H("go vet, staticcheck, golangci-lint: what is the difference?", "go vet, staticcheck, golangci-lint: מה ההבדל?"), a: H("go vet ships with Go and has near-zero false positives (printf, copylocks, unreachable...). staticcheck is a deeper analyzer (deprecated APIs, simplifications, bugs). golangci-lint is a runner that executes many linters (govet, staticcheck, errcheck, gosec, revive...) in one pass with a shared config (<code>.golangci.yml</code>) and caching; most teams run it in CI.", "go vet מגיע עם Go וכמעט בלי false positives (printf, copylocks, unreachable...). staticcheck הוא מנתח עמוק יותר (APIs שהוצאו משימוש, פישוטים, באגים). golangci-lint הוא מריץ שמפעיל הרבה linters (govet, staticcheck, errcheck, gosec, revive...) במעבר אחד עם הגדרות משותפות (<code>.golangci.yml</code>) ו-cache; רוב הצוותים מריצים אותו ב-CI.") },
      { level: 3, q: H("How would you build the image for this service?", "איך היית בונה את ה-image לשירות הזה?"), a: H("Multi-stage: <code>FROM golang:1.25 AS build</code>, copy go.mod/go.sum and <code>go mod download</code> first (cached layer), copy the code, <code>CGO_ENABLED=0 go build -trimpath -ldflags=\"-s -w\" -o /app .</code>; then <code>FROM gcr.io/distroless/static-debian12:nonroot</code>, <code>COPY --from=build /app /app</code>, <code>USER nonroot</code>, <code>ENTRYPOINT [\"/app\"]</code>. Use BuildKit cache mounts for <code>/root/.cache/go-build</code> and <code>GOOS/GOARCH</code> (or <code>--platform</code>) for multi-arch. Result: a ~10 MB image with no shell and no package manager.", "Multi-stage: <code>FROM golang:1.25 AS build</code>, מעתיקים go.mod/go.sum ומריצים <code>go mod download</code> קודם (שכבה ב-cache), מעתיקים את הקוד, <code>CGO_ENABLED=0 go build -trimpath -ldflags=\"-s -w\" -o /app .</code>; ואז <code>FROM gcr.io/distroless/static-debian12:nonroot</code>, <code>COPY --from=build /app /app</code>, <code>USER nonroot</code>, <code>ENTRYPOINT [\"/app\"]</code>. משתמשים ב-cache mounts של BuildKit ל-<code>/root/.cache/go-build</code> וב-<code>GOOS/GOARCH</code> (או <code>--platform</code>) ל-multi-arch. התוצאה: image של כ-10 MB בלי shell ובלי מנהל חבילות.") },
      { level: 4, q: H("You maintain 60 Go services. What goes into the shared CI template?", "אתה מתחזק 60 שירותי Go. מה נכנס לתבנית ה-CI המשותפת?"), a: H("A pinned Go toolchain (the go.mod <code>toolchain</code> line, GOTOOLCHAIN), <code>go mod tidy && git diff --exit-code</code>, <code>gofmt -l</code> must be empty, <code>go vet</code> plus golangci-lint with a central config, <code>go test -race -count=1 ./...</code> with coverage, govulncheck for reachable CVEs, a static reproducible build (<code>-trimpath</code>, <code>CGO_ENABLED=0</code>, version stamped with <code>-ldflags -X</code>), an SBOM and a signed image. Renovate keeps toolchain and modules current; the template is versioned so teams upgrade deliberately.", "toolchain של Go נעול (שורת ה-<code>toolchain</code> ב-go.mod, GOTOOLCHAIN), <code>go mod tidy && git diff --exit-code</code>, <code>gofmt -l</code> חייב להיות ריק, <code>go vet</code> ו-golangci-lint עם הגדרות מרכזיות, <code>go test -race -count=1 ./...</code> עם coverage, govulncheck ל-CVEs שבאמת נגישים מהקוד, build סטטי שניתן לשחזור (<code>-trimpath</code>, <code>CGO_ENABLED=0</code>, גרסה מוטבעת עם <code>-ldflags -X</code>), SBOM ו-image חתום. Renovate שומר את ה-toolchain וה-modules מעודכנים; התבנית מנוהלת בגרסאות כדי שצוותים ישדרגו בכוונה.") }
    ],
    tips: [
      H("<code>gofmt -w .</code> (or <code>go fmt ./...</code>) before every commit; in CI: <code>test -z \"$(gofmt -l .)\"</code>.", "לפני כל commit: <code>gofmt -w .</code> (או <code>go fmt ./...</code>). ב-CI: <code>test -z \"$(gofmt -l .)\"</code>."),
      H("<code>go vet ./...</code> is free and has almost no false positives: run it on every save.", "הפקודה <code>go vet ./...</code> בחינם וכמעט בלי false positives: הרץ אותה בכל שמירה."),
      H("<code>alias gt='go test ./...'</code> and <code>alias gtr='go test -race -count=1 ./...'</code>.", "שני aliases לכל יום: <code>alias gt='go test ./...'</code> ו-<code>alias gtr='go test -race -count=1 ./...'</code>."),
      H("<code>go test -run 'TestGetItem$' -v ./...</code> runs one test; <code>-count=1</code> skips the cache.", "להרצת בדיקה אחת: <code>go test -run 'TestGetItem$' -v ./...</code>. הדגל <code>-count=1</code> מדלג על ה-cache."),
      H("Static and small: <code>CGO_ENABLED=0 go build -trimpath -ldflags=\"-s -w\" -o bin/app .</code>, then <code>file bin/app</code>.", "סטטי וקטן: <code>CGO_ENABLED=0 go build -trimpath -ldflags=\"-s -w\" -o bin/app .</code>, ואז <code>file bin/app</code>."),
      H("<code>GOFLAGS=-mod=readonly</code> (the default since Go 1.16) makes builds fail instead of silently editing go.mod; pair it with <code>go mod tidy && git diff --exit-code</code> in CI.", "ההגדרה <code>GOFLAGS=-mod=readonly</code> (ברירת המחדל מאז Go 1.16) גורמת ל-builds להיכשל במקום לערוך את go.mod בשקט. ב-CI תוסיף לה <code>go mod tidy && git diff --exit-code</code>.")
    ],
    solution: [
      "go version",
      "go test ./...",
      "go mod init example.com/inventory",
      "cat go.mod",
      "gofmt -l .",
      "gofmt -d main.go",
      "gofmt -w .",
      "go vet ./...",
      { edit: D4 + "/main.go", replace: [['fmt.Printf("listening on %d\\n", addr)', 'fmt.Printf("listening on %s\\n", addr)']] },
      "go vet ./...",
      "go test ./...",
      { edit: D4 + "/main.go", replace: [["\titem := Item{", "\tw.Header().Set(\"Content-Type\", \"application/json\")\n\titem := Item{"]] },
      "go test -v ./...",
      "go test ./...",
      "go test ./...",
      "go test -count=1 ./...",
      "go build -o bin/inventory-cgo .",
      "file bin/inventory-cgo",
      "CGO_ENABLED=0 go build -o bin/inventory .",
      "file bin/inventory",
      "ldd bin/inventory",
      "./bin/inventory &",
      "curl -i localhost:8080/items/42",
      "curl -i -X POST localhost:8080/items/42",
      "curl -i localhost:8080/nope",
      "kill %1",
      { answer: "cgo" }
    ]
  });

  // ======================================================================
  // 5. Data race and goroutine leak
  // ======================================================================
  const D5 = "/home/dev/cart-svc";
  const MAIN5 = `package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	_ "net/http/pprof" // registers /debug/pprof/* on http.DefaultServeMux
)

type Server struct {
	carts   *Cache
	pricing Pricer
}

func main() {
	s := &Server{carts: NewCache(), pricing: newPricingClient("http://pricing.internal:8080")}

	// pprof on a separate, local-only port
	go func() { log.Println(http.ListenAndServe("localhost:6060", nil)) }()

	mux := http.NewServeMux()
	mux.HandleFunc("GET /price/{sku}", s.handlePrice)
	mux.HandleFunc("POST /cart/{user}", s.handleAdd)
	log.Println("cart listening on :8080, pprof on localhost:6060")
	log.Fatal(http.ListenAndServe(":8080", mux))
}

func (s *Server) handlePrice(w http.ResponseWriter, r *http.Request) {
	cents, err := s.fetchPrice(r.Context(), r.PathValue("sku"))
	if errors.Is(err, ErrTimeout) {
		http.Error(w, "pricing timeout", http.StatusGatewayTimeout)
		return
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]int{"cents": cents})
}

func (s *Server) handleAdd(w http.ResponseWriter, r *http.Request) {
	var it Item
	if err := json.NewDecoder(r.Body).Decode(&it); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	s.carts.Add(r.PathValue("user"), it)
	w.WriteHeader(http.StatusNoContent)
}
`;
  const PRICING5 = `package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strconv"
)

// Pricer is the pricing service. Tests replace it with a fake.
type Pricer interface {
	Price(ctx context.Context, sku string) (int, error)
}

type pricingClient struct {
	base string
	hc   *http.Client
}

func newPricingClient(base string) *pricingClient {
	return &pricingClient{base: base, hc: &http.Client{}}
}

func (p *pricingClient) Price(ctx context.Context, sku string) (int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.base+"/price/"+sku, nil)
	if err != nil {
		return 0, err
	}
	resp, err := p.hc.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("pricing: %s", resp.Status)
	}
	b, err := io.ReadAll(resp.Body)
	if err != nil {
		return 0, err
	}
	return strconv.Atoi(string(b))
}
`;
  const CACHE5 = `package main

// Item is one line in a cart.
type Item struct {
	SKU string \`json:"sku"\`
	Qty int    \`json:"qty"\`
}

// Cache keeps carts in memory, keyed by user ID.
// Handlers call it from many goroutines at once.
type Cache struct {
	carts map[string][]Item
}

func NewCache() *Cache {
	return &Cache{carts: make(map[string][]Item)}
}

func (c Cache) Get(user string) []Item {
	return c.carts[user]
}

func (c Cache) Add(user string, it Item) {
	c.carts[user] = append(c.carts[user], it)
}
`;
  const CACHE5_FIX = `package main

import (
	"slices"
	"sync"
)

// Item is one line in a cart.
type Item struct {
	SKU string \`json:"sku"\`
	Qty int    \`json:"qty"\`
}

// Cache keeps carts in memory, keyed by user ID.
// Handlers call it from many goroutines at once.
type Cache struct {
	mu    sync.RWMutex
	carts map[string][]Item
}

func NewCache() *Cache {
	return &Cache{carts: make(map[string][]Item)}
}

func (c *Cache) Get(user string) []Item {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return slices.Clone(c.carts[user])
}

func (c *Cache) Add(user string, it Item) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.carts[user] = append(c.carts[user], it)
}
`;
  const PRICE5 = `package main

import (
	"context"
	"errors"
	"time"
)

var ErrTimeout = errors.New("pricing: timeout")

type result struct {
	cents int
	err   error
}

// fetchPrice asks the pricing service, but gives up after 300ms.
func (s *Server) fetchPrice(ctx context.Context, sku string) (int, error) {
	ch := make(chan result)
	go func() {
		cents, err := s.pricing.Price(context.Background(), sku)
		ch <- result{cents, err}
	}()
	select {
	case r := <-ch:
		return r.cents, r.err
	case <-time.After(300 * time.Millisecond):
		return 0, ErrTimeout
	}
}
`;
  const PRICE5_FIX = `package main

import (
	"context"
	"errors"
	"time"
)

var ErrTimeout = errors.New("pricing: timeout")

// fetchPrice asks the pricing service, but gives up after 300ms.
// The deadline travels with ctx, so the HTTP call itself is cancelled: no goroutine is left behind.
func (s *Server) fetchPrice(ctx context.Context, sku string) (int, error) {
	ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	cents, err := s.pricing.Price(ctx, sku)
	if errors.Is(err, context.DeadlineExceeded) {
		return 0, ErrTimeout
	}
	return cents, err
}
`;
  const CTEST5 = `package main

import (
	"fmt"
	"sync"
	"testing"
)

func TestCacheConcurrentAdd(t *testing.T) {
	c := NewCache()
	var wg sync.WaitGroup
	for i := range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			user := fmt.Sprintf("u%d", i%5)
			c.Add(user, Item{SKU: "sku-1", Qty: 1})
			_ = c.Get(user)
		}()
	}
	wg.Wait()
	total := 0
	for i := range 5 {
		total += len(c.Get(fmt.Sprintf("u%d", i)))
	}
	if total != 50 {
		t.Fatalf("got %d items, want 50", total)
	}
}
`;
  const PTEST5 = `package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.uber.org/goleak"
)

// slowPricer never answers before ctx is done, like pricing during an incident.
type slowPricer struct{ calls chan context.Context }

func (p *slowPricer) Price(ctx context.Context, sku string) (int, error) {
	p.calls <- ctx
	<-ctx.Done()
	return 0, ctx.Err()
}

func TestFetchPriceTimesOut(t *testing.T) {
	defer goleak.VerifyNone(t)
	p := &slowPricer{calls: make(chan context.Context, 1)}
	s := &Server{pricing: p}
	_, err := s.fetchPrice(context.Background(), "sku-1")
	if !errors.Is(err, ErrTimeout) {
		t.Fatalf("err = %v, want ErrTimeout", err)
	}
	upstream := <-p.calls
	select {
	case <-upstream.Done():
	case <-time.After(time.Second):
		t.Error("the pricing call was not cancelled: its context outlives fetchPrice")
	}
}
`;
  function cache5(P) {
    const s = code(P, "cache.go"), struct = (s.match(/type\s+Cache\s+struct\s*\{([\s\S]*?)\n\}/) || [])[1] || "";
    const syncMap = /sync\.Map/.test(struct), mutex = /sync\.(RW)?Mutex/.test(struct);
    const ptr = (n) => new RegExp("func\\s*\\(\\s*\\w+\\s+\\*Cache\\s*\\)\\s*" + n + "\\s*\\(").test(s);
    const val = (n) => new RegExp("func\\s*\\(\\s*\\w+\\s+Cache\\s*\\)\\s*" + n + "\\s*\\(").test(s);
    const g = P.fn("cache.go", "Get"), a = P.fn("cache.go", "Add");
    const locked = (fn, rd) => !!fn && (rd ? /\.(RLock|Lock)\(\)/ : /\.Lock\(\)/).test(fn.body);
    const fixed = syncMap || (mutex && ptr("Get") && ptr("Add") && locked(g, true) && locked(a, false));
    return { fixed, mutex, syncMap, valGet: val("Get"), valAdd: val("Add"), getLine: P.line("cache.go", /\)\s*Get\s*\(/), addLine: P.line("cache.go", /\)\s*Add\s*\(/) };
  }
  function price5(P) {
    const fn = P.fn("price.go", "fetchPrice") || { body: "" }, b = fn.body;
    const cancelled = /context\.WithTimeout\(\s*ctx\s*,/.test(b) && /defer\s+cancel\(\)/.test(b) && /\.Price\(\s*ctx\s*,/.test(b) && !/context\.Background\(\)/.test(b);
    const noLeak = !/\bgo\s+func/.test(b) || /make\(\s*chan\s+\w+\s*,\s*[1-9]/.test(b);
    return { cancelled, noLeak, fixed: cancelled && noLeak };
  }
  const RACE5 = (c) => `==================
WARNING: DATA RACE
Write at 0x00c0001a6060 by goroutine 12:
  runtime.mapassign_faststr()
      /usr/local/go/src/internal/runtime/maps/runtime_faststr_swiss.go:263 +0x0
  example.com/cart.${c.valAdd ? "Cache.Add" : "(*Cache).Add"}()
      /home/dev/cart-svc/cache.go:${c.addLine + 1 + (c.mutex ? 2 : 0)} +0x10c
  example.com/cart.TestCacheConcurrentAdd.func1()
      /home/dev/cart-svc/cache_test.go:17 +0x15c

Previous read at 0x00c0001a6060 by goroutine 9:
  runtime.mapaccess1_faststr()
      /usr/local/go/src/internal/runtime/maps/runtime_faststr_swiss.go:103 +0x0
  example.com/cart.${c.valGet ? "Cache.Get" : "(*Cache).Get"}()
      /home/dev/cart-svc/cache.go:${c.getLine + 1 + (c.mutex ? 2 : 0)} +0x64
  example.com/cart.TestCacheConcurrentAdd.func1()
      /home/dev/cart-svc/cache_test.go:18 +0x1a4

Goroutine 12 (running) created at:
  example.com/cart.TestCacheConcurrentAdd()
      /home/dev/cart-svc/cache_test.go:14 +0x84
  testing.tRunner()
      /usr/local/go/src/testing/testing.go:1792 +0x225

Goroutine 9 (finished) created at:
  example.com/cart.TestCacheConcurrentAdd()
      /home/dev/cart-svc/cache_test.go:14 +0x84
  testing.tRunner()
      /usr/local/go/src/testing/testing.go:1792 +0x225
==================`;

  I.labs.push({
    id: "go-race-leak-lab", topic: "go", level: 3, icon: "🧵", minutes: 35,
    title: H("\"Data race and goroutine leak\": go test -race, sync.RWMutex, context cancellation and pprof", "\"Data race ודליפת goroutines\": go test -race, sync.RWMutex, ביטול עם context ו-pprof"),
    brief: H(
      "Two tickets on <code>cart-svc</code>, a Go service of the backend team. One: a few times a week a Pod crashes with <code>fatal error: concurrent map writes</code>, \"but the tests are green\". Two: memory grows all day and the Pods are restarted every night; the graphs show <code>go_goroutines</code> climbing to six digits whenever the pricing service is slow. You are in <code>~/cart-svc</code>. Find both bugs with the right tool, fix them, and prove the fixes.",
      "שני tickets על <code>cart-svc</code>, שירות Go של צוות ה-backend. הראשון: כמה פעמים בשבוע Pod קורס עם <code>fatal error: concurrent map writes</code>, \"אבל הבדיקות ירוקות\". השני: הזיכרון גדל כל היום וה-Pods עושים restart כל לילה; בגרפים <code>go_goroutines</code> מטפס לשש ספרות בכל פעם ששירות ה-pricing איטי. אתה בתיקייה <code>~/cart-svc</code>. מצא את שני הבאגים עם הכלי הנכון, תקן אותם, והוכח שהתיקונים עובדים."),
    lessons: ["go-concurrency", "pr-race-deadlock", "go-platform-toolbox"],
    commands: ["go test ./...", "go mod tidy", "go test -race -count=1 ./...", "go test -run <regex> -v ./...", "go vet ./...", "nano cache.go / nano price.go", "go run . &", "hey -n 2000 -c 50 http://localhost:8080/price/sku-1", "curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head", "go tool pprof -top http://localhost:6060/debug/pprof/goroutine", "kill %1"],
    view: [],
    setup(W, E) {
      E.code.project(W, D5, {
        lang: "go",
        files: { "go.mod": "module example.com/cart\n\ngo 1.25.4\n", "main.go": MAIN5, "pricing.go": PRICING5, "cache.go": CACHE5, "price.go": PRICE5, "cache_test.go": CTEST5, "price_test.go": PTEST5 },
        vet: (P) => { const c = cache5(P); if (!c.mutex) return []; const out = []; if (c.valGet) out.push({ file: "cache.go", line: c.getLine, col: 7, msg: `Get passes lock by value: example.com/cart.Cache contains sync.${/RWMutex/.test(code(P, "cache.go")) ? "RWMutex" : "Mutex"}` }); if (c.valAdd) out.push({ file: "cache.go", line: c.addLine, col: 7, msg: `Add passes lock by value: example.com/cart.Cache contains sync.${/RWMutex/.test(code(P, "cache.go")) ? "RWMutex" : "Mutex"}` }); return out; },
        tests: (P) => {
          const c = cache5(P), p = price5(P);
          const leakLog = p.noLeak ? [] : ["price_test.go:35: found unexpected goroutines:", `    [Goroutine 21 in state ${p.cancelled ? "chan send" : "chan receive (nil chan)"}, with ${p.cancelled ? "example.com/cart.(*Server).fetchPrice.func1" : "example.com/cart.(*slowPricer).Price"} on top of the stack:`, ...(p.cancelled ? [] : ["    example.com/cart.(*slowPricer).Price(0xc000012108, {0x6c1d40, 0x8ab4e0}, {0x0?, 0x0?})", "    \t/home/dev/cart-svc/price_test.go:17 +0x9c"]), "    example.com/cart.(*Server).fetchPrice.func1()", "    \t/home/dev/cart-svc/price.go:" + (p.cancelled ? 21 : 20) + " +0x5c", "    created by example.com/cart.(*Server).fetchPrice in goroutine 20", "    \t/home/dev/cart-svc/price.go:19 +0xd4", "    ]"];
          return [
            { name: "TestCacheConcurrentAdd", pass: true, ms: 3, race: c.fixed ? null : RACE5(c) },
            { name: "TestFetchPriceTimesOut", pass: p.fixed, ms: p.fixed ? 301 : 1302, log: (p.cancelled ? [] : ["price_test.go:33: the pricing call was not cancelled: its context outlives fetchPrice"]).concat(leakLog) }
          ];
        },
        ports: () => [8080, 6060],
        startLog: () => ["cart listening on :8080, pprof on localhost:6060"],
        app: (P) => { const p = price5(P); return (req, proc) => {
          proc.reqs = (proc.reqs || 0) + 1;
          if (/^\/price\/[\w-]+$/.test(req.path) && req.method === "GET") { const slow = proc.reqs % 10 < 3; return slow ? { status: 504, body: "pricing timeout\n", ms: 300, leak: p.fixed ? 0 : 1 } : { status: 200, body: '{"cents":1299}\n', ms: 40, headers: { "content-type": "application/json" } }; }
          if (/^\/cart\/\w+$/.test(req.path) && req.method === "POST") return { status: 204, body: "", ms: 1 };
          return null;
        }; },
        pprof: (P, proc) => { const leaked = Math.floor(proc.leaked || 0), total = 9 + leaked; return { total, rows: [[total, total, "runtime.gopark"], [0, leaked, "example.com/cart.(*Server).fetchPrice.func1"], [0, leaked, "runtime.chansend1"], [0, 4, "net/http.(*conn).serve"], [0, 2, "net/http.(*persistConn).readLoop"], [0, 2, "net/http.(*persistConn).writeLoop"], [0, 1, "main.main"]].filter(r => r[1] > 0), debug1: (leaked ? `${leaked} @ 0x43e0ae 0x40a2c5 0x40a0b2 0x6d1f05 0x478ce1\n#\t0x6d1f04\texample.com/cart.(*Server).fetchPrice.func1+0x84\t/home/dev/cart-svc/price.go:21\n\n` : "") + "4 @ 0x43e0ae 0x43a2f7 0x476d85 0x4e3c67 0x64bf2a 0x478ce1\n#\t0x64bf29\tnet/http.(*conn).serve+0x6a9\t/usr/local/go/src/net/http/server.go:2102\n\n1 @ 0x43e0ae 0x40b1e5 0x6d2a1b 0x43dc5b 0x478ce1\n#\t0x6d2a1a\tmain.main+0x23a\t/home/dev/cart-svc/main.go:26\n" }; }
      });
      E.host(W).cwd = D5;
    },
    tasks: [
      { id: "tidy", t: H("Run the tests: <code>go test ./...</code>. They don't even start. Read the error and let Go fix <code>go.mod</code> for you with <code>go mod tidy</code>.", "הרץ את הבדיקות: <code>go test ./...</code>. הן אפילו לא מתחילות. קרא את השגיאה ותן ל-Go לתקן את <code>go.mod</code> בשבילך עם <code>go mod tidy</code>."),
        why: H("<code>price_test.go</code> imports <code>go.uber.org/goleak</code>, but <code>go.mod</code> doesn't require it. Since Go 1.16 the go command never edits go.mod behind your back (<code>-mod=readonly</code>); <code>go mod tidy</code> adds what the code imports, removes what it doesn't, and writes the hashes to <code>go.sum</code>. In CI, run it and fail on <code>git diff</code>.", "<code>price_test.go</code> עושה import ל-<code>go.uber.org/goleak</code>, אבל <code>go.mod</code> לא דורש אותו. מאז Go 1.16 פקודת go אף פעם לא עורכת את go.mod מאחורי הגב שלך (<code>-mod=readonly</code>); <code>go mod tidy</code> מוסיף את מה שהקוד מייבא, מסיר את מה שלא, וכותב את ה-hashes ל-<code>go.sum</code>. ב-CI מריצים אותו ונכשלים אם יש <code>git diff</code>."),
        hints: [H("The error message even tells you the command. <code>tidy</code> handles every missing import at once.", "הודעת השגיאה אפילו אומרת לך את הפקודה. <code>tidy</code> מטפל בכל ה-imports החסרים בבת אחת."), H("<code>go mod tidy</code>, then <code>cat go.mod</code>", "<code>go mod tidy</code>, ואז <code>cat go.mod</code>")],
        check: (Q) => /go\.uber\.org\/goleak\s+v/.test(Q.file(D5 + "/go.mod") || "") && Q.code.some("gotest", x => x.setup) },
      { id: "green-lie", t: H("Now <code>go test ./...</code> runs. Which test passes, which fails? Then run it the way CI should: <code>go test -race -count=1 ./...</code>.", "עכשיו <code>go test ./...</code> רץ. איזו בדיקה עוברת ואיזו נכשלת? אחר כך הרץ אותו כמו ש-CI צריך: <code>go test -race -count=1 ./...</code>."),
        why: H("Without <code>-race</code>, <code>TestCacheConcurrentAdd</code> passes: 50 goroutines touching a plain map usually get lucky on a test machine. With <code>-race</code> the detector reports <b>WARNING: DATA RACE</b>: a write in <code>Add</code> and a read in <code>Get</code> on the same map with no synchronization, and it names both goroutines and where they were created. The race exists whether or not it crashes; in production, under real load, the runtime eventually catches it as <code>concurrent map writes</code> and kills the process.", "בלי <code>-race</code>, <code>TestCacheConcurrentAdd</code> עובר: 50 goroutines שנוגעים ב-map רגיל בדרך כלל מתמזלים על מכונת בדיקות. עם <code>-race</code> הגלאי מדווח <b>WARNING: DATA RACE</b>: כתיבה ב-<code>Add</code> וקריאה ב-<code>Get</code> לאותו map בלי סנכרון, והוא מציין את שני ה-goroutines ואיפה הם נוצרו. ה-race קיים בין אם זה קורס ובין אם לא; ב-production, תחת עומס אמיתי, ה-runtime בסוף תופס את זה כ-<code>concurrent map writes</code> והורג את התהליך."),
        hints: [H("Two runs: plain, then with the race detector and without the test cache.", "שתי ריצות: רגילה, ואז עם ה-race detector ובלי ה-cache של הבדיקות."), H("<code>go test ./...</code>, then <code>go test -race -count=1 ./...</code>", "<code>go test ./...</code>, ואז <code>go test -race -count=1 ./...</code>")],
        check: (Q) => Q.code.some("gotest", x => !x.race && x.results && x.results.TestCacheConcurrentAdd === true) && Q.code.some("gotest", x => x.raceSeen) },
      { id: "why-race", t: H("Decide: why did CI stay green for months while production crashed?", "החלט: למה ה-CI נשאר ירוק חודשים בזמן ש-production קרס?"),
        ask: {
          q: H("What is the honest explanation?", "מה ההסבר הכן?"),
          options: [
            H("The race only exists in production builds", "ה-race קיים רק ב-builds של production"),
            H("A race is timing-dependent, so a plain test passes most of the time. The race detector doesn't need the bad timing to happen: it tracks happens-before between goroutines and reports any unsynchronized access it sees. CI never ran with <code>-race</code> (and the cache replayed old passes).", "race תלוי תזמון, ולכן בדיקה רגילה עוברת רוב הזמן. ה-race detector לא צריך שהתזמון הרע יקרה בפועל: הוא עוקב אחרי happens-before בין goroutines ומדווח על כל גישה לא מסונכרנת שהוא רואה. ה-CI אף פעם לא רץ עם <code>-race</code> (וה-cache החזיר הצלחות ישנות)."),
            H("Go maps are safe for concurrent use; the crash was a Go runtime bug", "maps של Go בטוחים לשימוש מקבילי; הקריסה הייתה באג ב-runtime של Go")
          ], answer: 1,
          why: [H("It is the same code; production simply runs it with more cores and more load, so the bad interleaving finally happens.", "זה אותו קוד; production פשוט מריץ אותו עם יותר ליבות ויותר עומס, אז השזירה הרעה סוף סוף קורית."), null, H("Go maps are explicitly not safe for concurrent writes. The runtime even has a cheap check that throws <code>concurrent map writes</code> when it notices one.", "maps של Go במפורש לא בטוחים לכתיבות מקבילות. ל-runtime יש אפילו בדיקה זולה שזורקת <code>concurrent map writes</code> כשהיא שמה לב לכזאת.")],
          explain: H("Right. <code>go test -race</code> belongs in CI for every package with goroutines. It finds races only on code paths the tests execute, so concurrent tests (like this one) are what make it useful.", "נכון. <code>go test -race</code> שייך ל-CI בכל package שיש בו goroutines. הוא מוצא races רק במסלולי קוד שהבדיקות מריצות, ולכן בדיקות מקביליות (כמו הזאת) הן מה שעושה אותו שימושי.")
        },
        hints: [H("Does the detector need the crash to happen, or just the two unsynchronized accesses?", "הגלאי צריך שהקריסה תקרה, או רק את שתי הגישות הלא מסונכרנות?")] },
      { id: "mutex", t: H("Fix <code>Cache</code>: add a <code>sync.RWMutex</code> field, take <code>RLock</code> in <code>Get</code> and <code>Lock</code> in <code>Add</code>. Run <code>go vet ./...</code> (watch the receivers!) and then <code>go test -race -count=1 -run TestCache ./...</code>.", "תקן את <code>Cache</code>: הוסף שדה <code>sync.RWMutex</code>, קח <code>RLock</code> ב-<code>Get</code> ו-<code>Lock</code> ב-<code>Add</code>. הרץ <code>go vet ./...</code> (שים לב ל-receivers!) ואז <code>go test -race -count=1 -run TestCache ./...</code>."),
        why: H("If you kept <code>func (c Cache)</code>, vet says <b>passes lock by value</b>: each call gets a <b>copy</b> of the struct, including a copy of the mutex, so every goroutine locks its own private mutex and the race stays. Methods of a type with a mutex need pointer receivers (<code>func (c *Cache)</code>). Returning <code>slices.Clone</code> from <code>Get</code> stops callers from reading the slice while <code>Add</code> appends to it after the lock is released.", "אם השארת <code>func (c Cache)</code>, vet אומר <b>passes lock by value</b>: כל קריאה מקבלת <b>העתק</b> של ה-struct, כולל העתק של ה-mutex, אז כל goroutine נועל mutex פרטי משלו וה-race נשאר. methods של type עם mutex צריכים pointer receivers (<code>func (c *Cache)</code>). החזרת <code>slices.Clone</code> מ-<code>Get</code> מונעת ממי שקורא לקרוא את ה-slice בזמן ש-<code>Add</code> מוסיף לו אחרי שהנעילה שוחררה."),
        hints: [H("Struct field <code>mu sync.RWMutex</code>, then in each method: lock, <code>defer</code> unlock. Remember to import <code>sync</code>.", "שדה <code>mu sync.RWMutex</code> ב-struct, ואז בכל method: נעילה, ושחרור עם <code>defer</code>. אל תשכח import ל-<code>sync</code>."),
          H("<pre>func (c *Cache) Get(user string) []Item {\n\tc.mu.RLock()\n\tdefer c.mu.RUnlock()\n\treturn slices.Clone(c.carts[user])\n}\n\nfunc (c *Cache) Add(user string, it Item) {\n\tc.mu.Lock()\n\tdefer c.mu.Unlock()\n\tc.carts[user] = append(c.carts[user], it)\n}</pre>", "<pre>func (c *Cache) Get(user string) []Item {\n\tc.mu.RLock()\n\tdefer c.mu.RUnlock()\n\treturn slices.Clone(c.carts[user])\n}\n\nfunc (c *Cache) Add(user string, it Item) {\n\tc.mu.Lock()\n\tdefer c.mu.Unlock()\n\tc.carts[user] = append(c.carts[user], it)\n}</pre>")],
        check: (Q) => Q.code.some("govet", x => x.clean) && Q.code.some("gotest", x => x.race && x.results && x.results.TestCacheConcurrentAdd === true && !x.raceSeen) },
      { id: "leak-see", t: H("Now the leak, live. Start the service (<code>go run . &</code>), throw traffic at it while pricing is flaky (<code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>), and count goroutines through pprof: <code>curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -4</code> or <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>.", "עכשיו הדליפה, בשידור חי. הרם את השירות (<code>go run . &</code>), תזרוק עליו תעבורה בזמן ש-pricing לא יציב (<code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>), וספור goroutines דרך pprof: <code>curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -4</code> או <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>."),
        why: H("About 600 goroutines for 2000 requests: one per 504. They are all parked in <code>fetchPrice.func1</code> on <code>chansend1</code>. When <code>select</code> picks the timeout, nobody will ever read <code>ch</code>; the goroutine finishes its pricing call and then blocks forever on an <b>unbuffered</b> send. Each leaked goroutine pins its stack and everything it references. That is the memory graph that climbs all day.", "בערך 600 goroutines על 2000 בקשות: אחד לכל 504. כולם חונים ב-<code>fetchPrice.func1</code> על <code>chansend1</code>. כש-<code>select</code> בוחר ב-timeout, אף אחד לעולם לא יקרא מ-<code>ch</code>; ה-goroutine מסיים את הקריאה ל-pricing ואז נחסם לנצח על שליחה ל-channel <b>בלי buffer</b>. כל goroutine שדלף מחזיק את ה-stack שלו ואת כל מה שהוא מצביע עליו. זה גרף הזיכרון שמטפס כל היום."),
        hints: [H("pprof listens on <code>localhost:6060</code> because <code>main.go</code> imports <code>net/http/pprof</code>. Generate load first, then read the goroutine profile.", "pprof מאזין על <code>localhost:6060</code> כי <code>main.go</code> מייבא את <code>net/http/pprof</code>. קודם תייצר עומס, אחר כך תקרא את פרופיל ה-goroutines."), H("<code>go run . &</code>, <code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>, <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>", "<code>go run . &</code>, <code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>, <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>")],
        check: (Q) => Q.code.some("pprof", x => x.total > 300) },
      { id: "leak-fix", t: H("Fix <code>fetchPrice</code> for real: derive a context with a 300 ms timeout from the caller's <code>ctx</code>, <code>defer cancel()</code>, and pass it to <code>Price</code>, so the HTTP call itself is cancelled. No goroutine, no channel. Map <code>context.DeadlineExceeded</code> to <code>ErrTimeout</code>. Prove it with <code>go test -race -count=1 ./...</code>: everything green.", "תקן את <code>fetchPrice</code> באמת: גזור context עם timeout של 300 ms מה-<code>ctx</code> של מי שקורא, <code>defer cancel()</code>, והעבר אותו ל-<code>Price</code>, כך שקריאת ה-HTTP עצמה תבוטל. בלי goroutine, בלי channel. מפה את <code>context.DeadlineExceeded</code> ל-<code>ErrTimeout</code>. תוכיח עם <code>go test -race -count=1 ./...</code>: הכל ירוק."),
        why: H("A buffered channel (<code>make(chan result, 1)</code>) would stop the leak, but the pricing request would still run to the end for nobody, holding a connection: wasted work exactly when pricing is overloaded. Passing the deadline down cancels the request on the wire; it also inherits the caller's cancellation (the client hung up, the server is shutting down). goleak in the test fails on any goroutine left behind, so the leak can't come back silently.", "channel עם buffer (<code>make(chan result, 1)</code>) היה עוצר את הדליפה, אבל הבקשה ל-pricing עדיין הייתה רצה עד הסוף בשביל אף אחד, ומחזיקה חיבור: עבודה מבוזבזת בדיוק כש-pricing בעומס. העברת ה-deadline למטה מבטלת את הבקשה על הרשת; היא גם יורשת את הביטול של מי שקרא (ה-client ניתק, השרת נסגר). goleak בבדיקה נכשל על כל goroutine שנשאר מאחור, כך שהדליפה לא יכולה לחזור בשקט."),
        hints: [H("The whole function becomes about 8 lines: <code>context.WithTimeout</code>, <code>defer cancel()</code>, one call, one <code>errors.Is</code>.", "כל הפונקציה הופכת לבערך 8 שורות: <code>context.WithTimeout</code>, <code>defer cancel()</code>, קריאה אחת, ו-<code>errors.Is</code> אחד."),
          H("<pre>ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)\ndefer cancel()\ncents, err := s.pricing.Price(ctx, sku)\nif errors.Is(err, context.DeadlineExceeded) {\n\treturn 0, ErrTimeout\n}\nreturn cents, err</pre>Delete the <code>result</code> type too (unused).", "<pre>ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)\ndefer cancel()\ncents, err := s.pricing.Price(ctx, sku)\nif errors.Is(err, context.DeadlineExceeded) {\n\treturn 0, ErrTimeout\n}\nreturn cents, err</pre>מחק גם את ה-type בשם <code>result</code> (לא בשימוש).")],
        check: (Q) => Q.code.some("gotest", x => x.race && x.all) },
      { id: "leak-prove", t: H("Prove it in the running service: restart it (<code>kill %1</code>, <code>go run . &</code>), send the same load, and read the goroutine count again.", "תוכיח את זה בשירות שרץ: הפעל אותו מחדש (<code>kill %1</code>, <code>go run . &</code>), שלח את אותו עומס, וקרא שוב את מספר ה-goroutines."),
        why: H("A dozen goroutines after 2000 requests, the same as at startup. The 504s are still there (pricing is still flaky), but each one now costs nothing after it returns. On a dashboard, alert on <code>go_goroutines</code> trending up while traffic is flat: it is the earliest signal of a leak, long before memory.", "תריסר goroutines אחרי 2000 בקשות, כמו בעלייה. ה-504 עדיין שם (pricing עדיין לא יציב), אבל כל אחד לא עולה כלום אחרי שהוא חוזר. בדשבורד, תתריע כש-<code>go_goroutines</code> במגמת עלייה בזמן שהתעבורה שטוחה: זה הסימן הכי מוקדם לדליפה, הרבה לפני הזיכרון."),
        hints: [H("Same three commands as before, after a restart.", "אותן שלוש פקודות כמו קודם, אחרי restart."), H("<code>kill %1</code>, <code>go run . &</code>, <code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>, <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>", "<code>kill %1</code>, <code>go run . &</code>, <code>hey -n 2000 -c 50 http://localhost:8080/price/sku-1</code>, <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>")],
        check: (Q) => Q.code.after("pprof", x => x.total > 300, "pprof", x => x.total < 50) && Q.code.after("gotest", x => x.race && x.all, "pprof", x => x.total < 50) },
      { id: "syncmap", t: H("Decide: a reviewer suggests replacing the map and mutex with <code>sync.Map</code>. Good idea here?", "החלט: reviewer מציע להחליף את ה-map וה-mutex ב-<code>sync.Map</code>. רעיון טוב כאן?"),
        ask: {
          q: H("When is sync.Map the right tool?", "מתי sync.Map הוא הכלי הנכון?"),
          options: [
            H("Always: it is the thread-safe map, so it is always better than map + mutex", "תמיד: זה ה-map הבטוח ל-threads, אז הוא תמיד עדיף על map עם mutex"),
            H("Mostly for keys written once and read many times, or goroutines working on disjoint keys. Here every <code>Add</code> is a read-modify-write of a slice, which sync.Map can't make atomic without extra locking, and it loses type safety. A typed map with <code>RWMutex</code> is clearer and correct.", "בעיקר למפתחות שנכתבים פעם אחת ונקראים הרבה פעמים, או ל-goroutines שעובדים על מפתחות נפרדים. כאן כל <code>Add</code> הוא read-modify-write של slice, ש-sync.Map לא יכול להפוך לאטומי בלי נעילה נוספת, והוא מאבד type safety. map עם טיפוסים ו-<code>RWMutex</code> ברור ונכון יותר."),
            H("Never: sync.Map is deprecated", "אף פעם: sync.Map הוצא משימוש")
          ], answer: 1,
          why: [H("The Go docs say the opposite: \"Most code should use a plain Go map instead, with separate locking or coordination\".", "התיעוד של Go אומר את ההפך: \"Most code should use a plain Go map instead, with separate locking or coordination\"."), null, H("It is not deprecated; it is a specialised tool (and since Go 1.24 it is built on a faster concurrent hash trie).", "הוא לא הוצא משימוש; זה כלי ייעודי (ומאז Go 1.24 הוא בנוי על hash trie מקבילי ומהיר יותר).")],
          explain: H("Right. Pick the primitive from the access pattern: mutex for compound updates, RWMutex when reads dominate, sync.Map for append-only caches, channels for handing ownership between goroutines, atomics for counters. And if contention shows in a profile, shard the map.", "נכון. בוחרים את הכלי לפי דפוס הגישה: mutex לעדכונים מורכבים, RWMutex כשקריאות הן הרוב, sync.Map ל-caches שרק מוסיפים להם, channels להעברת בעלות בין goroutines, ו-atomics למונים. ואם בפרופיל רואים contention, מחלקים את ה-map ל-shards.")
        },
        hints: [H("Look at what <code>Add</code> does: read the slice, append, write it back.", "תסתכל מה <code>Add</code> עושה: קורא את ה-slice, מוסיף, כותב בחזרה.")] }
    ],
    debrief: H(
      "Two classic Go production bugs, each with its own tool. The <b>data race</b> was invisible to plain tests and obvious to <code>go test -race</code>; the fix was a mutex, and vet's copylocks check caught the trap of value receivers that copy it. The <b>goroutine leak</b> came from a goroutine sending on an unbuffered channel nobody reads after a timeout; the goroutine profile (<code>net/http/pprof</code>, <code>go tool pprof -top</code>) showed thousands parked on the same line, and the idiomatic fix was to pass a deadline down with <code>context.WithTimeout</code> instead of racing a goroutine against a timer. goleak in the tests keeps it fixed.",
      "שני באגים קלאסיים של Go ב-production, לכל אחד הכלי שלו. ה-<b>data race</b> היה בלתי נראה לבדיקות רגילות וברור ל-<code>go test -race</code>; התיקון היה mutex, ובדיקת copylocks של vet תפסה את המלכודת של value receivers שמעתיקים אותו. ה-<b>דליפת goroutines</b> נבעה מ-goroutine ששולח ל-channel בלי buffer שאף אחד לא קורא ממנו אחרי timeout; פרופיל ה-goroutines (<code>net/http/pprof</code>, <code>go tool pprof -top</code>) הראה אלפים שחונים על אותה שורה, והתיקון המקובל היה להעביר deadline למטה עם <code>context.WithTimeout</code> במקום להריץ goroutine במרוץ מול טיימר. goleak בבדיקות שומר שזה יישאר מתוקן."),
    followups: [
      { level: 1, q: H("What does <code>defer mu.Unlock()</code> give you over calling Unlock at the end?", "מה <code>defer mu.Unlock()</code> נותן לעומת קריאה ל-Unlock בסוף?"), a: H("The unlock runs on every return path, including early returns and panics, so you can't leave the mutex locked by accident (a deadlock for everyone else). The cost is tiny since Go 1.14 (open-coded defers). Keep critical sections short: don't hold a lock across I/O.", "השחרור רץ בכל מסלול יציאה, כולל returns מוקדמים ו-panics, ולכן אי אפשר להשאיר את ה-mutex נעול בטעות (deadlock לכל השאר). המחיר זניח מאז Go 1.14 (open-coded defers). שומרים על critical sections קצרים: לא מחזיקים נעילה בזמן I/O.") },
      { level: 2, q: H("How do you find a goroutine leak in a running Pod?", "איך מוצאים דליפת goroutines ב-Pod שרץ?"), a: H("Watch <code>go_goroutines</code> (Prometheus client exports it) against traffic. Then <code>kubectl port-forward</code> to the pprof port and run <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>, or <code>curl ...?debug=1</code> for grouped stacks: thousands of goroutines with the same stack, parked in chan send/receive or select, point at the line. Keep pprof on a separate, non-public port.", "עוקבים אחרי <code>go_goroutines</code> (ה-client של Prometheus מייצא אותו) מול התעבורה. אחר כך <code>kubectl port-forward</code> ל-port של pprof ומריצים <code>go tool pprof -top http://localhost:6060/debug/pprof/goroutine</code>, או <code>curl ...?debug=1</code> ל-stacks מקובצים: אלפי goroutines עם אותו stack, חונים ב-chan send/receive או ב-select, מצביעים על השורה. מחזיקים את pprof על port נפרד שאינו ציבורי.") },
      { level: 3, q: H("Every goroutine you start: what must you be able to answer about it?", "על כל goroutine שאתה מפעיל: על מה אתה חייב לדעת לענות?"), a: H("How does it stop? Who waits for it? Every goroutine needs an exit path (context cancellation, a closed channel, a done signal) and an owner that waits for it (WaitGroup, errgroup). errgroup.WithContext ties both together: the first error cancels the rest, Wait returns when all exited. A goroutine whose only exit is \"the other side reads my channel\" is a leak waiting for a timeout.", "איך הוא נעצר? מי מחכה לו? לכל goroutine צריך מסלול יציאה (ביטול context, channel שנסגר, אות סיום) ובעלים שמחכה לו (WaitGroup, errgroup). errgroup.WithContext קושר את שניהם: השגיאה הראשונה מבטלת את השאר, ו-Wait חוזר כשכולם יצאו. goroutine שהיציאה היחידה שלו היא \"הצד השני יקרא מה-channel שלי\" הוא דליפה שמחכה ל-timeout.") },
      { level: 4, q: H("How would you make races and leaks rare across 60 Go services?", "איך היית הופך races ודליפות לנדירים בכל 60 שירותי ה-Go?"), a: H("<code>go test -race</code> in the shared CI template (and a nightly race-enabled soak test, since the detector only sees executed paths). goleak in TestMain for packages that start goroutines. golangci-lint with govet copylocks, contextcheck/noctx, and a rule against <code>context.Background()</code> in request paths. A standard service skeleton that wires pprof on an internal port, <code>go_goroutines</code> and heap alerts, and continuous profiling (Pyroscope/Parca) so the leak shows up as a diff between two deploys.", "להכניס את <code>go test -race</code> לתבנית ה-CI המשותפת (ועוד soak test לילי עם race, כי הגלאי רואה רק מסלולים שרצו). goleak ב-TestMain ל-packages שמפעילים goroutines. golangci-lint עם copylocks של govet, contextcheck/noctx, וחוק נגד <code>context.Background()</code> במסלולי בקשה. שלד שירות סטנדרטי שמחבר pprof על port פנימי, התראות על <code>go_goroutines</code> ועל ה-heap, ו-continuous profiling (Pyroscope/Parca) כדי שהדליפה תופיע כ-diff בין שני deploys.") }
    ],
    tips: [
      H("<code>go test -race -count=1 ./...</code> in CI, always. Locally: <code>alias gtr='go test -race -count=1 ./...'</code>.", "ב-CI תמיד מריצים <code>go test -race -count=1 ./...</code>. מקומית: <code>alias gtr='go test -race -count=1 ./...'</code>."),
      H("One test, verbose, no cache: <code>go test -race -count=1 -run '^TestCacheConcurrentAdd$' -v ./...</code>. <code>-count=20</code> repeats it to shake out flakes.", "בדיקה אחת, מפורט, בלי cache: <code>go test -race -count=1 -run '^TestCacheConcurrentAdd$' -v ./...</code>. <code>-count=20</code> מריץ אותה שוב ושוב כדי לנער flakes."),
      H("<code>go tool pprof -http=:0 http://localhost:6060/debug/pprof/goroutine</code> opens the flame graph in a browser on a free port.", "כדי לפתוח את ה-flame graph בדפדפן על port פנוי: <code>go tool pprof -http=:0 http://localhost:6060/debug/pprof/goroutine</code>."),
      H("Quick count without tools: <code>curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -1</code>.", "ספירה מהירה בלי כלים: <code>curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -1</code>."),
      H("In a Pod: <code>kubectl port-forward deploy/cart 6060</code>, then the same pprof URLs on localhost.", "ב-Pod: <code>kubectl port-forward deploy/cart 6060</code>, ואז אותם URLs של pprof על localhost."),
      H("<code>go vet ./...</code> catches copied mutexes (copylocks); <code>golangci-lint run</code> adds errcheck, staticcheck and more in one pass.", "הפקודה <code>go vet ./...</code> תופסת mutexes מועתקים (copylocks), ו-<code>golangci-lint run</code> מוסיף errcheck, staticcheck ועוד במעבר אחד.")
    ],
    solution: [
      "go test ./...",
      "go mod tidy",
      "cat go.mod",
      "go test ./...",
      "go test -race -count=1 ./...",
      { answer: "why-race" },
      { write: D5 + "/cache.go", content: CACHE5_FIX.replace("func (c *Cache) Get", "func (c Cache) Get").replace("func (c *Cache) Add", "func (c Cache) Add") },
      "go vet ./...",
      { write: D5 + "/cache.go", content: CACHE5_FIX },
      "go vet ./...",
      "go test -race -count=1 -run TestCache ./...",
      "go run . &",
      "hey -n 2000 -c 50 http://localhost:8080/price/sku-1",
      "curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -4",
      "go tool pprof -top http://localhost:6060/debug/pprof/goroutine",
      { write: D5 + "/price.go", content: PRICE5_FIX },
      "go test -race -count=1 ./...",
      "kill %1",
      "go run . &",
      "hey -n 2000 -c 50 http://localhost:8080/price/sku-1",
      "go tool pprof -top http://localhost:6060/debug/pprof/goroutine",
      { answer: "syncmap" }
    ]
  });

  // ======================================================================
  // 6. Graceful shutdown and timeouts, in Kubernetes
  // ======================================================================
  const D6 = "/home/dev/payments-gw";
  const MAIN6 = `package main

import (
	"log"
	"net/http"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("ok\\n"))
	})
	mux.HandleFunc("POST /charge", chargeHandler)

	log.Println("payments-gw listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}
`;
  const MAIN6_FIX = `package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("ok\\n"))
	})
	mux.HandleFunc("POST /charge", chargeHandler)

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	// SIGTERM is what the kubelet sends; os.Interrupt is Ctrl+C on your laptop.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()

	go func() {
		log.Println("payments-gw listening on :8080")
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down: draining in-flight requests")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("forced shutdown: %v", err)
	}
	log.Println("bye")
}
`;
  const HANDLER6 = `package main

import (
	"io"
	"net/http"
)

var bankURL = "http://bank-adapter.internal:9000"

// upstream is shared by every request: one connection pool to the bank.
var upstream = &http.Client{}

func chargeHandler(w http.ResponseWriter, r *http.Request) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, bankURL+"/v1/authorize", r.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := upstream.Do(req)
	if err != nil {
		http.Error(w, "bank unavailable", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
}
`;
  const HTEST6 = `package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// The bank accepts the connection and never answers, like during last month's incident.
func TestChargeWhenBankHangs(t *testing.T) {
	block := make(chan struct{})
	bank := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { <-block }))
	defer bank.Close()
	defer close(block)
	bankURL = bank.URL

	start := time.Now()
	rec := httptest.NewRecorder()
	chargeHandler(rec, httptest.NewRequest(http.MethodPost, "/charge", strings.NewReader(\`{"order_id":"o-1"}\`)))

	if rec.Code != http.StatusBadGateway {
		t.Fatalf("status = %d, want 502", rec.Code)
	}
	if d := time.Since(start); d > 10*time.Second {
		t.Fatalf("took %v: the bank call needs a timeout", d)
	}
}
`;
  const LINT6 = `version: "2"
linters:
  enable:
    - gosec
    - noctx
    - bodyclose
`;
  const DEPLOY6 = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-gw
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payments-gw
  template:
    metadata:
      labels:
        app: payments-gw
    spec:
      containers:
        - name: gw
          image: registry.example.com/payments-gw:1.8.0
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 5
`;
  const DEPLOY6_FIX = DEPLOY6.replace("    spec:\n      containers:", "    spec:\n      terminationGracePeriodSeconds: 35\n      containers:") + `          lifecycle:
            preStop:
              sleep:
                seconds: 5
`;
  function gw6(P) {
    const m = code(P, "main.go"), h = code(P, "handler.go");
    const ct = h.match(/upstream\s*=\s*&http\.Client\{[^}]*Timeout:\s*(\d+)\s*\*\s*time\.(Second|Millisecond)/);
    const clientTmo = ct ? (+ct[1]) * (ct[2] === "Second" ? 1 : 0.001) : null;
    const sb = (m.match(/&http\.Server\{([\s\S]*?)\n\t\}/) || m.match(/&http\.Server\{([^}]*)\}/) || [])[1];
    const has = (k) => !!sb && new RegExp("\\b" + k + ":").test(sb);
    const rawListen = /\bhttp\.ListenAndServe\(/.test(m);
    const signals = /signal\.(NotifyContext|Notify)\(/.test(m) && /SIGTERM/.test(m);
    const shutdown = /\.Shutdown\(/.test(m);
    const fatalTrap = /log\.Fatal\w*\(\s*srv\.ListenAndServe\(\)\s*\)/.test(m);
    const st = m.match(/context\.WithTimeout\([^,]+,\s*(\d+)\s*\*\s*time\.Second\)/);
    const shutdownTmo = st ? +st[1] : null;
    // log lines the student wrote after the signal arrives
    const after = m.slice(Math.max(0, m.indexOf("<-ctx.Done()"), m.indexOf("<-sig"), m.indexOf("<-quit")));
    const logs = [...after.matchAll(/log\.Print(?:ln|f)?\("([^"%]*)/g)].map(x => x[1].trim()).filter(x => x && !/forced|error|fail|listen/i.test(x));
    return { clientTmo, server: !!sb, rht: has("ReadHeaderTimeout"), wt: has("WriteTimeout"), rawListen, signals, shutdown, fatalTrap, shutdownTmo, logs };
  }
  function deploy6(W) {
    const y = E6(W).read(W, D6 + "/deploy/deployment.yaml") || "";
    const tg = y.match(/terminationGracePeriodSeconds:\s*(\d+)/), tgps = tg ? +tg[1] : 30;
    const pre = y.match(/preStop:\s*\n\s*sleep:\s*\n\s*seconds:\s*(\d+)/) || y.match(/preStop:[\s\S]*?command:\s*\[[^\]]*"sleep"\s*,\s*"(\d+)"/);
    return { tgps, preStop: pre ? +pre[1] : 0, exec: /preStop:[\s\S]*?command:/.test(y) };
  }
  const E6 = () => I.labEngine;

  I.labs.push({
    id: "go-graceful-shutdown-lab", topic: "go", level: 4, icon: "🛬", minutes: 40, stepSec: 1,
    title: H("Zero-downtime deploys for a Go service: server timeouts, client timeouts, SIGTERM, Shutdown and preStop", "deploy בלי downtime לשירות Go: timeouts בשרת וב-client, SIGTERM, Shutdown ו-preStop"),
    brief: H(
      "Every deploy of <code>payments-gw</code> produces a burst of 502s at the edge and a few \"charge status unknown\" tickets. Last month the bank adapter hung and the gateway's goroutines piled up until the Pods were OOM-killed. The backend team asks the SRE (you) to make the service behave in Kubernetes: bounded calls, a server that can't be held open forever, a clean drain on SIGTERM, and a Deployment whose timing gives it the chance. You are in <code>~/payments-gw</code>: <code>main.go</code>, <code>handler.go</code>, a test, a <code>.golangci.yml</code> and <code>deploy/deployment.yaml</code>.",
      "כל deploy של <code>payments-gw</code> מייצר גל של 502 ב-edge וכמה tickets של \"סטטוס חיוב לא ידוע\". בחודש שעבר ה-bank adapter נתקע וה-goroutines של ה-gateway הצטברו עד שה-Pods נהרגו ב-OOM. צוות ה-backend מבקש מה-SRE (אתה) לגרום לשירות להתנהג נכון ב-Kubernetes: קריאות עם גבול זמן, שרת שאי אפשר להחזיק פתוח לנצח, ניקוז נקי ב-SIGTERM, ו-Deployment שהתזמון שלו נותן לו את ההזדמנות. אתה בתיקייה <code>~/payments-gw</code>: <code>main.go</code>, <code>handler.go</code>, בדיקה, <code>.golangci.yml</code> ו-<code>deploy/deployment.yaml</code>."),
    lessons: ["go-http-server-internals", "k8s-probes", "flow-k8s-pod-lifecycle", "math-retries-timeouts-limits"],
    commands: ["go test -timeout 30s ./...", "golangci-lint run", "nano handler.go / nano main.go", "go vet ./...", "go build -o bin/gw .", "./bin/gw &", "curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &", "kill -TERM %1", "jobs / wait", "nano deploy/deployment.yaml"],
    view: [],
    setup(W, E) {
      E.code.project(W, D6, {
        lang: "go",
        files: { "go.mod": "module example.com/payments-gw\n\ngo 1.25.4\n", "main.go": MAIN6, "handler.go": HANDLER6, "handler_test.go": HTEST6, ".golangci.yml": LINT6, "deploy/deployment.yaml": DEPLOY6 },
        tests: (P) => { const g = gw6(P); return g.clientTmo && g.clientTmo <= 10 ? [{ name: "TestChargeWhenBankHangs", pass: true, ms: Math.round(g.clientTmo * 1000) + 2 }] : [{ name: "TestChargeWhenBankHangs", hang: true, stack: ["", "goroutine 7 [select]:", "net/http.(*persistConn).roundTrip(0xc0001b8240, 0xc0002a4140)", "\t/usr/local/go/src/net/http/transport.go:2826 +0x9ac", "net/http.(*Transport).roundTrip(0xc0000e2000, 0xc0001fe000)", "\t/usr/local/go/src/net/http/transport.go:706 +0xa6b", "net/http.(*Client).do(0x9a2be0, 0xc0001fe000)", "\t/usr/local/go/src/net/http/client.go:731 +0x8f6", "example.com/payments-gw.chargeHandler({0x7b1f28, 0xc0001c4080}, 0xc0001fc000)", "\t/home/dev/payments-gw/handler.go:20 +0x1c5", "example.com/payments-gw.TestChargeWhenBankHangs(0xc000003a40)", "\t/home/dev/payments-gw/handler_test.go:21 +0x2b4"] }]; },
        lint: (P) => {
          const g = gw6(P), out = [];
          if (g.rawListen) out.push({ file: "main.go", line: P.line("main.go", /http\.ListenAndServe\(/), col: (P.src("main.go").split("\n")[P.line("main.go", /http\.ListenAndServe\(/) - 1] || "").indexOf("http.ListenAndServe") + 1, msg: "G114: Use of net/http serve function that has no support for setting timeouts", linter: "gosec" });
          if (g.server && !g.rht) out.push({ file: "main.go", line: P.line("main.go", /&http\.Server\{/), col: (P.src("main.go").split("\n")[P.line("main.go", /&http\.Server\{/) - 1] || "").indexOf("&http.Server") + 1, msg: "G112: Potential Slowloris Attack because ReadHeaderTimeout is not configured in the http.Server", linter: "gosec" });
          return out;
        },
        ports: () => [8080],
        startLog: () => ["payments-gw listening on :8080"],
        app: () => (req) => {
          if (req.path === "/healthz") return { status: 200, body: "ok\n", ms: 1 };
          if (req.path === "/charge" && req.method === "POST") return { status: 200, body: '{"status":"authorized"}\n', ms: 4000, headers: { "content-type": "application/json" } };
          if (req.path === "/charge") return { status: 405, body: "Method Not Allowed\n", ms: 1, headers: { allow: "POST" } };
          return null;
        },
        graceful: (P) => {
          const g = gw6(P);
          if (!g.signals || !g.shutdown) return { ok: false };
          if (g.fatalTrap) return { ok: false, exit: 1, log: g.logs.slice(0, 1).concat("http: Server closed") };
          const shutIdx = g.logs.length > 1 ? g.logs.length - 1 : g.logs.length;
          return { ok: true, timeout: g.shutdownTmo || 5, log: g.logs.slice(0, shutIdx), exitLog: g.logs.slice(shutIdx) };
        }
      });
      E.host(W).cwd = D6;
    },
    tasks: [
      { id: "hang", t: H("Run the tests with a deadline: <code>go test -timeout 30s ./...</code>. Read the panic: which line is stuck, and why?", "הרץ את הבדיקות עם deadline: <code>go test -timeout 30s ./...</code>. קרא את ה-panic: איזו שורה תקועה, ולמה?"),
        why: H("<code>http.Client{}</code> has <b>no timeout</b>. A bank that accepts the connection and never answers holds the handler goroutine forever (<code>persistConn.roundTrip</code> in <code>select</code>). In production that is a goroutine, a socket and a request body per stuck call, until OOM. <code>-timeout</code> turns a silent hang into a panic with every goroutine's stack (the default is 10 minutes).", "ל-<code>http.Client{}</code> <b>אין timeout</b>. בנק שמקבל את החיבור ואף פעם לא עונה מחזיק את ה-goroutine של ה-handler לנצח (<code>persistConn.roundTrip</code> בתוך <code>select</code>). ב-production זה goroutine, socket ו-body של בקשה על כל קריאה תקועה, עד OOM. <code>-timeout</code> הופך תקיעה שקטה ל-panic עם ה-stack של כל goroutine (ברירת המחדל היא 10 דקות)."),
        hints: [H("Without <code>-timeout</code> you would wait 10 minutes.", "בלי <code>-timeout</code> היית מחכה 10 דקות."), H("<code>go test -timeout 30s ./...</code>", "<code>go test -timeout 30s ./...</code>")],
        check: (Q) => Q.code.some("gotest", x => !!x.hang) },
      { id: "client", t: H("Bound the bank call: give <code>upstream</code> a <code>Timeout</code> (say <code>5 * time.Second</code>, the test needs ≤ 10 s) and run the tests again.", "תגביל את הקריאה לבנק: תן ל-<code>upstream</code> שדה <code>Timeout</code> (נגיד <code>5 * time.Second</code>, הבדיקה דורשת עד 10 s) והרץ שוב את הבדיקות."),
        why: H("<code>Client.Timeout</code> bounds the whole exchange: connect, TLS, headers <b>and</b> reading the body. The request also carries <code>r.Context()</code>, so if the caller hangs up the bank call is cancelled too; whichever comes first wins. Pick the value from the bank's p99.9, and keep it below the server's <code>WriteTimeout</code> and the gateway's own upstream timeout, or you'll answer after nobody is listening.", "<code>Client.Timeout</code> מגביל את כל ההתכתבות: connect, TLS, headers <b>וגם</b> קריאת ה-body. הבקשה נושאת גם את <code>r.Context()</code>, כך שאם מי שקרא ניתק, הקריאה לבנק מתבטלת גם היא; מה שקורה קודם מנצח. בוחרים את הערך מה-p99.9 של הבנק, ושומרים אותו מתחת ל-<code>WriteTimeout</code> של השרת ול-timeout של ה-gateway שמעליו, אחרת תענה אחרי שאף אחד כבר לא מקשיב."),
        hints: [H("Add the <code>time</code> import to <code>handler.go</code>.", "הוסף את ה-import של <code>time</code> ל-<code>handler.go</code>."), H("<code>var upstream = &http.Client{Timeout: 5 * time.Second}</code>, then <code>go test -timeout 30s ./...</code>", "<code>var upstream = &http.Client{Timeout: 5 * time.Second}</code>, ואז <code>go test -timeout 30s ./...</code>")],
        check: (Q) => Q.code.some("gotest", x => x.all) },
      { id: "lint", t: H("Run the team's linters: <code>golangci-lint run</code>. Then replace <code>http.ListenAndServe</code> with your own <code>&http.Server{...}</code> that sets <code>ReadHeaderTimeout</code>, <code>ReadTimeout</code>, <code>WriteTimeout</code> and <code>IdleTimeout</code>, until the linter prints <code>0 issues.</code>", "הרץ את ה-linters של הצוות: <code>golangci-lint run</code>. ואז החלף את <code>http.ListenAndServe</code> ב-<code>&http.Server{...}</code> משלך שמגדיר <code>ReadHeaderTimeout</code>, <code>ReadTimeout</code>, <code>WriteTimeout</code> ו-<code>IdleTimeout</code>, עד שה-linter מדפיס <code>0 issues.</code>"),
        why: H("<code>http.ListenAndServe</code> uses a zero-value server: <b>no timeouts at all</b>. A client that sends headers one byte a minute (Slowloris) holds a goroutine and a file descriptor forever; enough of them and you run out. gosec G114 flags the helper, G112 flags a Server without <code>ReadHeaderTimeout</code>. <code>WriteTimeout</code> must be longer than your slowest legitimate handler (here: bank timeout 5 s plus margin), otherwise the client gets a cut connection mid-answer.", "<code>http.ListenAndServe</code> משתמש בשרת עם ערכי אפס: <b>בלי שום timeout</b>. client ששולח headers בקצב של בייט לדקה (Slowloris) מחזיק goroutine ו-file descriptor לנצח; מספיק כאלה ונגמרים המשאבים. gosec G114 מסמן את פונקציית העזר, ו-G112 מסמן Server בלי <code>ReadHeaderTimeout</code>. <code>WriteTimeout</code> חייב להיות ארוך מה-handler הלגיטימי האיטי ביותר (כאן: timeout של 5 s לבנק ועוד מרווח), אחרת ה-client מקבל חיבור שנחתך באמצע התשובה."),
        hints: [H("Build a <code>srv := &http.Server{Addr: \":8080\", Handler: mux, ...}</code> and call <code>srv.ListenAndServe()</code>.", "בנה <code>srv := &http.Server{Addr: \":8080\", Handler: mux, ...}</code> וקרא ל-<code>srv.ListenAndServe()</code>."),
          H("<pre>srv := &http.Server{\n\tAddr:              \":8080\",\n\tHandler:           mux,\n\tReadHeaderTimeout: 5 * time.Second,\n\tReadTimeout:       10 * time.Second,\n\tWriteTimeout:      15 * time.Second,\n\tIdleTimeout:       60 * time.Second,\n}</pre>then <code>golangci-lint run</code>", "<pre>srv := &http.Server{\n\tAddr:              \":8080\",\n\tHandler:           mux,\n\tReadHeaderTimeout: 5 * time.Second,\n\tReadTimeout:       10 * time.Second,\n\tWriteTimeout:      15 * time.Second,\n\tIdleTimeout:       60 * time.Second,\n}</pre>ואז <code>golangci-lint run</code>")],
        check: (Q) => Q.code.some("lint", x => !x.clean) && Q.code.after("lint", x => !x.clean, "lint", x => x.clean) },
      { id: "drop", t: H("Reproduce the deploy errors. Build and start the gateway (<code>go build -o bin/gw .</code>, <code>./bin/gw &</code>), start a charge in the background (it takes ~4 s: <code>curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &</code>), and immediately send what the kubelet sends: <code>kill -TERM %1</code>.", "תשחזר את השגיאות של ה-deploy. בנה והרם את ה-gateway (<code>go build -o bin/gw .</code>, <code>./bin/gw &</code>), התחל חיוב ברקע (לוקח בערך 4 שניות: <code>curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &</code>), ומיד שלח את מה שה-kubelet שולח: <code>kill -TERM %1</code>."),
        why: H("<code>curl: (52) Empty reply from server</code>. A Go program that doesn't handle SIGTERM gets the default action: it dies immediately, and every in-flight request loses its connection. At the edge that is a 502; for a charge it is worse, because the bank may have authorized it and nobody recorded the answer. Every rolling update does this to every old Pod.", "<code>curl: (52) Empty reply from server</code>. תוכנית Go שלא מטפלת ב-SIGTERM מקבלת את פעולת ברירת המחדל: היא מתה מיד, וכל בקשה באמצע מאבדת את החיבור. ב-edge זה 502; בחיוב זה גרוע יותר, כי ייתכן שהבנק אישר ואף אחד לא רשם את התשובה. כל rolling update עושה את זה לכל Pod ישן."),
        hints: [H("The server is job <code>%1</code>, the curl is job <code>%2</code>. Kill the server, not the curl.", "השרת הוא job מספר <code>%1</code>, ה-curl הוא job מספר <code>%2</code>. תהרוג את השרת, לא את ה-curl."), H("<code>go build -o bin/gw .</code>, <code>./bin/gw &</code>, <code>curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &</code>, <code>kill -TERM %1</code>", "<code>go build -o bin/gw .</code>, <code>./bin/gw &</code>, <code>curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &</code>, <code>kill -TERM %1</code>")],
        check: (Q) => Q.code.some("kill", x => x.proc === "go" && x.dropped > 0) },
      { id: "graceful", t: H("Make it drain. Catch SIGTERM with <code>signal.NotifyContext</code>, run <code>ListenAndServe</code> in a goroutine (treat <code>http.ErrServerClosed</code> as normal), and after the signal call <code>srv.Shutdown</code> with a 20 s deadline. Rebuild and repeat the experiment: the charge must complete.", "תגרום לו לנקז. תפוס SIGTERM עם <code>signal.NotifyContext</code>, הרץ את <code>ListenAndServe</code> ב-goroutine (והתייחס ל-<code>http.ErrServerClosed</code> כרגיל), ואחרי הסיגנל קרא ל-<code>srv.Shutdown</code> עם deadline של 20 שניות. בנה מחדש וחזור על הניסוי: החיוב חייב להסתיים."),
        why: H("<code>Shutdown</code> closes the listeners (no new connections), closes idle keep-alive connections, and waits for active requests to finish or for the context to expire. Note the trap: <code>log.Fatal(srv.ListenAndServe())</code> looks fine, but <code>ListenAndServe</code> returns <code>ErrServerClosed</code> the moment <code>Shutdown</code> starts, so <code>log.Fatal</code> exits the process before the drain, the same drop as before, now with exit status 1. The listener goroutine must ignore <code>ErrServerClosed</code>, and <code>main</code> must wait for <code>Shutdown</code> to return.", "<code>Shutdown</code> סוגר את ה-listeners (בלי חיבורים חדשים), סוגר חיבורי keep-alive שלא בשימוש, ומחכה שבקשות פעילות יסתיימו או שה-context יפוג. שים לב למלכודת: <code>log.Fatal(srv.ListenAndServe())</code> נראה תקין, אבל <code>ListenAndServe</code> מחזיר <code>ErrServerClosed</code> ברגע ש-<code>Shutdown</code> מתחיל, ולכן <code>log.Fatal</code> מסיים את התהליך לפני הניקוז: אותה נפילה כמו קודם, הפעם עם exit status 1. ה-goroutine של ה-listener חייב להתעלם מ-<code>ErrServerClosed</code>, ו-<code>main</code> חייב לחכות ש-<code>Shutdown</code> יחזור."),
        hints: [H("Shape: <code>ctx, stop := signal.NotifyContext(...)</code>; <code>go func() { ... srv.ListenAndServe() ... }()</code>; <code>&lt;-ctx.Done()</code>; <code>srv.Shutdown(shutdownCtx)</code>.", "המבנה: <code>ctx, stop := signal.NotifyContext(...)</code>; <code>go func() { ... srv.ListenAndServe() ... }()</code>; <code>&lt;-ctx.Done()</code>; <code>srv.Shutdown(shutdownCtx)</code>."),
          H("<pre>ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)\ndefer stop()\ngo func() {\n\tif err := srv.ListenAndServe(); err != nil &amp;&amp; !errors.Is(err, http.ErrServerClosed) {\n\t\tlog.Fatalf(\"listen: %v\", err)\n\t}\n}()\n&lt;-ctx.Done()\nlog.Println(\"shutting down: draining in-flight requests\")\nshutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)\ndefer cancel()\nif err := srv.Shutdown(shutdownCtx); err != nil {\n\tlog.Printf(\"forced shutdown: %v\", err)\n}</pre>Then rebuild, <code>./bin/gw &</code>, the background curl, <code>kill -TERM %1</code>.", "<pre>ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)\ndefer stop()\ngo func() {\n\tif err := srv.ListenAndServe(); err != nil &amp;&amp; !errors.Is(err, http.ErrServerClosed) {\n\t\tlog.Fatalf(\"listen: %v\", err)\n\t}\n}()\n&lt;-ctx.Done()\nlog.Println(\"shutting down: draining in-flight requests\")\nshutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)\ndefer cancel()\nif err := srv.Shutdown(shutdownCtx); err != nil {\n\tlog.Printf(\"forced shutdown: %v\", err)\n}</pre>ואז בנה מחדש, <code>./bin/gw &</code>, ה-curl ברקע, <code>kill -TERM %1</code>.")],
        check: (Q) => Q.code.some("kill", x => x.proc === "go" && x.graceful && x.completed > 0 && x.dropped === 0) },
      { id: "endpoints", t: H("Decide: with graceful shutdown in place, a few 502s still appear on every deploy, in the first second after a Pod gets SIGTERM. Why?", "החלט: עם graceful shutdown במקום, עדיין מופיעים כמה 502 בכל deploy, בשנייה הראשונה אחרי ש-Pod מקבל SIGTERM. למה?"),
        ask: {
          q: H("Where do the new requests come from?", "מאיפה מגיעות הבקשות החדשות?"),
          options: [
            H("Shutdown has a bug and drops requests", "ב-Shutdown יש באג והוא מפיל בקשות"),
            H("Deleting a Pod starts two things at once: the kubelet sends SIGTERM, and the control plane removes the Pod from the EndpointSlices, which kube-proxy, the ingress controller and the mesh learn about a little later. In that gap they still send new connections to a Pod whose listener is already closed.", "מחיקת Pod מתחילה שני דברים במקביל: ה-kubelet שולח SIGTERM, וה-control plane מסיר את ה-Pod מה-EndpointSlices, ו-kube-proxy, ה-ingress controller וה-mesh לומדים על זה קצת אחר כך. בפער הזה הם עדיין שולחים חיבורים חדשים ל-Pod שה-listener שלו כבר סגור."),
            H("The readiness probe kills the Pod too early", "ה-readiness probe הורג את ה-Pod מוקדם מדי")
          ], answer: 1,
          why: [H("Shutdown finished the in-flight charge in your test. The failures are new connections, which Shutdown correctly refuses.", "Shutdown סיים את החיוב שהיה באמצע בבדיקה שלך. הכישלונות הם חיבורים חדשים, ו-Shutdown דוחה אותם כמו שצריך."), null, H("Readiness never kills a Pod; it only removes it from Service endpoints. (Liveness restarts containers.)", "readiness אף פעם לא הורג Pod; הוא רק מוציא אותו מה-endpoints של ה-Service. (liveness הוא זה שעושה restart ל-containers).")],
          explain: H("Right. SIGTERM and endpoint removal race. The fix is to keep serving for a few seconds after SIGTERM, until every load balancer has stopped sending: a <code>preStop</code> hook that sleeps, then Shutdown.", "נכון. SIGTERM והסרת ה-endpoint מתחרים זה בזה. התיקון הוא להמשיך לשרת כמה שניות אחרי SIGTERM, עד שכל load balancer הפסיק לשלוח: <code>preStop</code> hook שישן, ורק אז Shutdown.")
        },
        hints: [H("Who else, besides the kubelet, reacts to a Pod being deleted?", "מי עוד, חוץ מה-kubelet, מגיב למחיקת Pod?")] },
      { id: "deploy", t: H("Fix the timing in <code>deploy/deployment.yaml</code>: add a <code>preStop</code> hook that sleeps 5 s, and set <code>terminationGracePeriodSeconds</code> so that preStop + your 20 s Shutdown deadline fit inside it with margin.", "תקן את התזמון ב-<code>deploy/deployment.yaml</code>: הוסף <code>preStop</code> hook שישן 5 שניות, והגדר <code>terminationGracePeriodSeconds</code> כך ש-preStop ועוד ה-deadline של 20 שניות ל-Shutdown ייכנסו בתוכו עם מרווח."),
        why: H("Timeline: Pod deleted ← preStop runs (5 s, the endpoints propagate) ← SIGTERM ← Shutdown drains (up to 20 s) ← exit. The grace period counts from the start, <b>including</b> preStop; when it runs out the kubelet sends SIGKILL. 5 + 20 = 25, so 30 s is the bare minimum and 35 gives margin. The image is distroless, with no <code>/bin/sleep</code>: use the built-in <code>sleep</code> action (<code>lifecycle.preStop.sleep.seconds</code>, Kubernetes 1.30+) instead of <code>exec: [\"sleep\", \"5\"]</code>.", "ציר הזמן: Pod נמחק ← preStop רץ (5 שניות, ה-endpoints מתעדכנים) ← SIGTERM ← Shutdown מנקז (עד 20 שניות) ← יציאה. ה-grace period נספר מההתחלה, <b>כולל</b> preStop; כשהוא נגמר ה-kubelet שולח SIGKILL. 5 + 20 = 25, אז 30 שניות זה המינימום ו-35 נותן מרווח. ה-image הוא distroless, בלי <code>/bin/sleep</code>: השתמש בפעולת ה-<code>sleep</code> המובנית (<code>lifecycle.preStop.sleep.seconds</code>, Kubernetes 1.30 ומעלה) במקום <code>exec: [\"sleep\", \"5\"]</code>."),
        hints: [H("<code>terminationGracePeriodSeconds</code> goes in the Pod spec (next to <code>containers:</code>); <code>lifecycle</code> goes inside the container.", "<code>terminationGracePeriodSeconds</code> נכנס ל-spec של ה-Pod (ליד <code>containers:</code>); <code>lifecycle</code> נכנס בתוך ה-container."),
          H("<pre>    spec:\n      terminationGracePeriodSeconds: 35\n      containers:\n        - name: gw\n          ...\n          lifecycle:\n            preStop:\n              sleep:\n                seconds: 5</pre>", "<pre>    spec:\n      terminationGracePeriodSeconds: 35\n      containers:\n        - name: gw\n          ...\n          lifecycle:\n            preStop:\n              sleep:\n                seconds: 5</pre>")],
        check: (Q, W) => { const d = deploy6(W), g = gw6(Q.code.P(D6)); return d.preStop >= 3 && d.tgps > d.preStop + (g.shutdownTmo || 20); } },
      { id: "order", t: H("Decide: the Shutdown deadline is 20 s, but some charges legitimately take 40 s (a 3-D Secure flow). What do you change?", "החלט: ה-deadline של Shutdown הוא 20 שניות, אבל חלק מהחיובים לוקחים באופן לגיטימי 40 שניות (תהליך 3-D Secure). מה אתה משנה?"),
        ask: {
          q: H("The right change:", "השינוי הנכון:"),
          options: [
            H("Nothing: Kubernetes waits for requests to finish by itself", "כלום: Kubernetes מחכה שבקשות יסתיימו בעצמו"),
            H("Raise the Shutdown deadline above the longest legitimate request (and WriteTimeout, and the client timeout with it), then raise terminationGracePeriodSeconds above preStop + Shutdown. Better still, make long operations asynchronous (accept, return 202, finish from a queue) so a deploy never has to wait 40 s.", "להעלות את ה-deadline של Shutdown מעל הבקשה הלגיטימית הארוכה ביותר (ואיתו את WriteTimeout ואת ה-timeout של ה-client), ואז להעלות את terminationGracePeriodSeconds מעל preStop ועוד Shutdown. עוד יותר טוב: להפוך פעולות ארוכות לאסינכרוניות (לקבל, להחזיר 202, לסיים מתוך queue) כך ש-deploy לעולם לא יצטרך לחכות 40 שניות."),
            H("Set terminationGracePeriodSeconds to 0 so Pods restart faster", "להגדיר terminationGracePeriodSeconds ל-0 כדי שה-Pods יעלו מחדש מהר יותר")
          ], answer: 1,
          why: [H("Kubernetes only waits up to terminationGracePeriodSeconds, then SIGKILLs. It knows nothing about requests.", "Kubernetes מחכה רק עד terminationGracePeriodSeconds, ואז שולח SIGKILL. הוא לא יודע כלום על בקשות."), null, H("0 means immediate SIGKILL: every in-flight request on every deploy is dropped.", "0 אומר SIGKILL מיידי: כל בקשה באמצע נופלת בכל deploy.")],
          explain: H("Right. The timeouts form a chain and must be consistent: client timeout ≤ WriteTimeout ≤ Shutdown deadline, and preStop + Shutdown deadline < terminationGracePeriodSeconds. Long grace periods also slow rollouts and node drains, which is why long work belongs in a queue.", "נכון. ה-timeouts יוצרים שרשרת וחייבים להיות עקביים: timeout של ה-client ≤ WriteTimeout ≤ deadline של Shutdown, ו-preStop ועוד ה-deadline של Shutdown קטן מ-terminationGracePeriodSeconds. grace periods ארוכים גם מאטים rollouts ו-drain של nodes, ובגלל זה עבודה ארוכה שייכת ל-queue.")
        },
        hints: [H("Who enforces the 20 s, and who enforces the grace period?", "מי אוכף את ה-20 שניות, ומי אוכף את ה-grace period?")] }
    ],
    debrief: H(
      "You made a Go service safe to deploy and safe to depend on. <b>Outbound</b>: <code>http.Client{Timeout}</code> plus the request context, so a hung dependency costs seconds, not goroutines. <b>Inbound</b>: an explicit <code>http.Server</code> with <code>ReadHeaderTimeout</code>, <code>ReadTimeout</code>, <code>WriteTimeout</code>, <code>IdleTimeout</code> (gosec G112/G114). <b>Lifecycle</b>: <code>signal.NotifyContext</code> for SIGTERM, <code>srv.Shutdown</code> with a deadline, and no <code>log.Fatal(srv.ListenAndServe())</code> trap. <b>Platform</b>: a <code>preStop</code> sleep to cover endpoint propagation and a grace period longer than preStop + drain. That chain of timeouts is what senior SREs check in every service review.",
      "הפכת שירות Go לבטוח ל-deploy ובטוח לתלות בו. <b>החוצה</b>: <code>http.Client{Timeout}</code> ועוד ה-context של הבקשה, כך שתלות תקועה עולה שניות, לא goroutines. <b>פנימה</b>: <code>http.Server</code> מפורש עם <code>ReadHeaderTimeout</code>, <code>ReadTimeout</code>, <code>WriteTimeout</code>, <code>IdleTimeout</code> (gosec G112/G114). <b>מחזור חיים</b>: <code>signal.NotifyContext</code> ל-SIGTERM, <code>srv.Shutdown</code> עם deadline, ובלי המלכודת של <code>log.Fatal(srv.ListenAndServe())</code>. <b>פלטפורמה</b>: <code>preStop</code> שישן כדי לכסות את עדכון ה-endpoints, ו-grace period ארוך מ-preStop ועוד הניקוז. שרשרת ה-timeouts הזאת היא מה ש-SRE ותיקים בודקים בכל review של שירות."),
    followups: [
      { level: 1, q: H("What is the difference between SIGTERM and SIGKILL?", "מה ההבדל בין SIGTERM ל-SIGKILL?"), a: H("SIGTERM is a request to stop: the process can catch it, finish its work and exit. SIGKILL can't be caught or ignored: the kernel ends the process immediately. Kubernetes sends SIGTERM (or the image's STOPSIGNAL), waits terminationGracePeriodSeconds (default 30), then SIGKILL. Exit code 143 = 128+15 (TERM), 137 = 128+9 (KILL, also what OOM kills look like).", "SIGTERM היא בקשה לעצור: התהליך יכול לתפוס אותה, לסיים את העבודה ולצאת. אי אפשר לתפוס או להתעלם מ-SIGKILL: ה-kernel מסיים את התהליך מיד. Kubernetes שולח SIGTERM (או את ה-STOPSIGNAL של ה-image), מחכה terminationGracePeriodSeconds (ברירת מחדל 30), ואז SIGKILL. exit code 143 = 128+15 (TERM), ו-137 = 128+9 (KILL, וגם כך נראה OOM kill).") },
      { level: 2, q: H("Your container's entrypoint is <code>sh -c \"./gw\"</code>. Graceful shutdown never runs. Why?", "ה-entrypoint של ה-container שלך הוא <code>sh -c \"./gw\"</code>. ה-graceful shutdown אף פעם לא רץ. למה?"), a: H("SIGTERM goes to PID 1, which is the shell. sh doesn't forward signals to its child, so gw never sees it and is SIGKILLed after the grace period. Use the exec form (<code>ENTRYPOINT [\"/gw\"]</code>), or <code>exec ./gw</code> inside the script, or a tiny init (tini, <code>--init</code>) that forwards signals.", "SIGTERM נשלח ל-PID 1, שהוא ה-shell. sh לא מעביר סיגנלים לילד שלו, אז gw אף פעם לא רואה אותו ומקבל SIGKILL אחרי ה-grace period. משתמשים בצורת ה-exec (<code>ENTRYPOINT [\"/gw\"]</code>), או ב-<code>exec ./gw</code> בתוך הסקריפט, או ב-init קטנטן (tini, <code>--init</code>) שמעביר סיגנלים.") },
      { level: 3, q: H("What does Shutdown not handle for you?", "במה Shutdown לא מטפל בשבילך?"), a: H("Hijacked connections (WebSockets) and long-lived streams: Shutdown doesn't wait for them; use <code>srv.RegisterOnShutdown</code> to tell them to close. Background goroutines, consumers and batch work: cancel their context and wait (errgroup) after Shutdown. Flushing telemetry (OTel exporters, logs) and closing DB pools. And readiness: some teams also flip /readyz to failing on SIGTERM, which helps load balancers that health-check instead of watching endpoints.", "חיבורים שנלקחו (WebSockets) ו-streams ארוכים: Shutdown לא מחכה להם; משתמשים ב-<code>srv.RegisterOnShutdown</code> כדי להגיד להם להיסגר. goroutines ברקע, consumers ועבודות batch: מבטלים את ה-context שלהם ומחכים (errgroup) אחרי Shutdown. שליחת טלמטריה שנשארה (OTel exporters, לוגים) וסגירת DB pools. ו-readiness: יש צוותים שגם מכשילים את /readyz ב-SIGTERM, וזה עוזר ל-load balancers שבודקים בריאות במקום לעקוב אחרי endpoints.") },
      { level: 4, q: H("Design the zero-downtime contract between the platform and 60 service teams.", "תכנן את החוזה ל-zero-downtime בין הפלטפורמה ל-60 צוותי שירות."), a: H("A service skeleton (or library) that owns the server: explicit timeouts, SIGTERM handling, Shutdown, readiness flip, telemetry flush. A Helm/Kustomize base with preStop sleep, a grace period derived from the declared max request time, PodDisruptionBudgets, maxUnavailable 0 / maxSurge 25%, and readiness distinct from liveness. Policy checks (Kyverno/OPA) for grace period ≥ preStop + drain and exec-form entrypoints. And proof: a deploy-under-load test in CI/staging that fails the pipeline on any 5xx during a rollout, plus an SLO alert on error bursts aligned with deploy events.", "שלד שירות (או ספרייה) שאחראי על השרת: timeouts מפורשים, טיפול ב-SIGTERM, Shutdown, הכשלת readiness, שליחת טלמטריה. בסיס Helm/Kustomize עם preStop sleep, grace period שנגזר מזמן הבקשה המקסימלי שהצוות מצהיר עליו, PodDisruptionBudgets, maxUnavailable 0 / maxSurge 25%, ו-readiness נפרד מ-liveness. בדיקות policy (Kyverno/OPA) ל-grace period ≥ preStop ועוד הניקוז ול-entrypoint בצורת exec. והוכחה: בדיקת deploy תחת עומס ב-CI או ב-staging שמכשילה את ה-pipeline על כל 5xx בזמן rollout, ועוד התראת SLO על גלי שגיאות שמתואמים עם אירועי deploy.") }
    ],
    tips: [
      H("Never wait 10 minutes for a hung test: <code>go test -timeout 30s ./...</code>. The panic prints every goroutine's stack.", "אל תחכה 10 דקות לבדיקה תקועה: <code>go test -timeout 30s ./...</code>. ה-panic מדפיס את ה-stack של כל goroutine."),
      H("<code>golangci-lint run</code> with gosec flags missing server timeouts (G112, G114); <code>golangci-lint run --fix</code> applies the auto-fixable ones.", "עם gosec, הפקודה <code>golangci-lint run</code> מסמנת timeouts חסרים בשרת (G112, G114), ו-<code>golangci-lint run --fix</code> מחיל את מה שאפשר לתקן אוטומטית."),
      H("Test shutdown locally exactly like the kubelet: <code>./bin/gw &</code>, a slow <code>curl ... &</code>, then <code>kill -TERM %1</code>. In a cluster: <code>kubectl delete pod &lt;pod&gt;</code> while <code>hey</code> runs.", "תבדוק shutdown מקומית בדיוק כמו ה-kubelet: <code>./bin/gw &</code>, <code>curl ... &</code> איטי, ואז <code>kill -TERM %1</code>. ב-cluster: <code>kubectl delete pod &lt;pod&gt;</code> בזמן ש-<code>hey</code> רץ."),
      H("Exit codes in <code>kubectl describe pod</code>: 143 = SIGTERM, 137 = SIGKILL or OOM. <code>kubectl get pod -o jsonpath='{.spec.terminationGracePeriodSeconds}'</code> shows the grace period.", "exit codes ב-<code>kubectl describe pod</code>: 143 = SIGTERM, 137 = SIGKILL או OOM. <code>kubectl get pod -o jsonpath='{.spec.terminationGracePeriodSeconds}'</code> מראה את ה-grace period."),
      H("Distroless has no shell: prefer <code>lifecycle.preStop.sleep.seconds</code> over <code>exec: [\"sleep\", \"5\"]</code>, and debug with <code>kubectl debug -it &lt;pod&gt; --image=busybox --target=gw</code>.", "ב-distroless אין shell: עדיף <code>lifecycle.preStop.sleep.seconds</code> על <code>exec: [\"sleep\", \"5\"]</code>, ולדיבאג השתמש ב-<code>kubectl debug -it &lt;pod&gt; --image=busybox --target=gw</code>.")
    ],
    solution: [
      "cat main.go",
      "go test -timeout 30s ./...",
      { edit: D6 + "/handler.go", replace: [['import (\n\t"io"\n\t"net/http"\n)', 'import (\n\t"io"\n\t"net/http"\n\t"time"\n)'], ["var upstream = &http.Client{}", "var upstream = &http.Client{Timeout: 5 * time.Second}"]] },
      "go test -timeout 30s ./...",
      "golangci-lint run",
      "go build -o bin/gw .",
      "./bin/gw &",
      "curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &",
      "kill -TERM %1",
      "wait",
      { write: D6 + "/main.go", content: MAIN6_FIX },
      "golangci-lint run",
      "go vet ./...",
      "go build -o bin/gw .",
      "./bin/gw &",
      "curl -s -X POST localhost:8080/charge -d '{\"order_id\":\"o-1\"}' &",
      "kill -TERM %1",
      { answer: "endpoints" },
      { write: D6 + "/deploy/deployment.yaml", content: DEPLOY6_FIX },
      "cat deploy/deployment.yaml",
      { answer: "order" }
    ]
  });
})();
