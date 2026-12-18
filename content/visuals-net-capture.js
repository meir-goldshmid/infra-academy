// Visual explainers for packet capture and traffic mirroring / flow logs. Format: CONTENT_SCHEMA.md ("Visual explainer")
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const b = (en, he) => ({ en, he });
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };

  V("net-packet-capture", {
    kind: "scene", h: 300, after: 3,
    t: b("What a handshake, a drop and a reject look like in tcpdump", "איך handshake, drop ו-reject נראים ב-tcpdump"),
    intro: b("tcpdump runs on the client. The kernel hands it a copy of every packet that matches the filter.", "tcpdump רץ על ה-client. ה-kernel מעביר לו עותק של כל packet שמתאים ל-filter."),
    nodes: {
      c: [110, 80, "Client", "10.0.1.20"],
      f: [360, 80, "Firewall", b("SG / NACL", "SG או NACL")],
      s: [610, 80, "Server", "10.0.2.15"],
      t: [110, 230, "tcpdump", "BPF: tcp port 443"]
    },
    links: [["c", "f"], ["f", "s"], ["c", "t"]],
    steps: [
      { go: ["c>f>s", "c>t"], say: b("The client sends a SYN. The kernel copies it to tcpdump before it leaves.", "ה-client שולח SYN. ה-kernel מעתיק אותו ל-tcpdump לפני שהוא יוצא."), pkt: "10.0.1.20.51834 > 10.0.2.15.443: Flags [S]" },
      { go: ["s>f>c", "c>t"], say: b("The server agrees: SYN-ACK. The time between [S] and [S.] is one round trip.", "השרת מסכים: SYN-ACK. הזמן בין [S] ל-[S.] הוא round trip אחד."), pkt: "10.0.2.15.443 > 10.0.1.20.51834: Flags [S.]" },
      { go: ["c>f>s", "c>t"], say: b("ACK, then data in [P.] lines. The connection is up.", "ACK, ואחריו נתונים בשורות [P.]. החיבור עלה."), pkt: "Flags [.] ack 1  ->  Flags [P.] length 517" },
      { go: "c>f", drop: true, hot: ["f"], say: b("Now port 5432, and the firewall silently drops the SYN. The client tries again after 1 s, 2 s, 4 s…", "עכשיו port 5432, וה-firewall זורק את ה-SYN בשקט. ה-client מנסה שוב אחרי 1 s, אחרי 2 s, אחרי 4 s…"), pkt: "[S] [S] [S] [S]  ->  Connection timed out", set: { c: b("waiting…", "מחכה…") } },
      { go: ["c>f>s", "s>f>c"], hot: ["s"], say: b("The firewall allows it, but nothing listens on the port. The server answers at once with a reset.", "ה-firewall מתיר, אבל אף אחד לא מאזין על ה-port. השרת עונה מיד עם reset."), pkt: "[S]  then  [R.]  ->  Connection refused", set: { c: "10.0.1.20" } },
      { go: ["c>f", "f>c"], hot: ["f"], say: b("A firewall that rejects with ICMP answers instead of the host. Its own address appears in the line.", "firewall שדוחה עם ICMP עונה במקום השרת. הכתובת שלו מופיעה בשורה."), pkt: "ICMP host 10.0.2.15 unreachable - admin prohibited  ->  No route to host" }
    ]
  });

  V("net-traffic-mirroring-flows", {
    kind: "scene", h: 340, after: 3,
    t: b("One request, two copies: a mirror for the sensors and a flow record for the SIEM", "בקשה אחת, שני עותקים: mirror ל-sensors ורשומת flow ל-SIEM"),
    nodes: {
      i: [90, 70, "Internet", "203.0.113.9"],
      w: [330, 70, "Web VM", "eni-0a1b2c3d", { w: 150 }],
      n: [590, 70, "NLB", "UDP 4789"],
      z: [590, 190, "Zeek + Suricata", b("sensors", "sensors"), { w: 180 }],
      f: [330, 190, "Flow logs", b("every 60 s", "כל 60 s"), { w: 150 }],
      s: [330, 295, "SIEM", b("search + alerts", "חיפוש והתראות"), { w: 150 }]
    },
    links: [["i", "w"], ["w", "n"], ["n", "z"], ["w", "f"], ["f", "s"], ["z", "s"]],
    steps: [
      { go: "i>w", say: b("A client on the internet opens HTTPS to the web server.", "client מהאינטרנט פותח HTTPS לשרת ה-web."), pkt: "203.0.113.9.51000 > 10.0.4.17.443: Flags [S]" },
      { go: "w>n>z", say: b("The hypervisor copies the packet from the ENI, wraps it in VXLAN and sends it to the NLB, which passes it to a sensor. The VM doesn't know.", "ה-hypervisor מעתיק את ה-packet מה-ENI, עוטף אותו ב-VXLAN ושולח ל-NLB, שמעביר אותו ל-sensor. ה-VM לא יודע על זה."), pkt: "udp/4789 VXLAN { original packet, truncated to 256 bytes }" },
      { go: "z>s", say: b("Zeek writes protocol logs, Suricata matches signatures. Both send small events to the SIEM, not the packets.", "Zeek כותב לוגים לפי פרוטוקול, ו-Suricata משווה לחתימות. שניהם שולחים ל-SIEM אירועים קטנים, לא את ה-packets."), pkt: "ssl.log: server_name=api.shop.example  ja4=t13d1516h2_..." },
      { go: "w>f", say: b("Separately, the cloud counts the conversation. At the end of the interval it writes one line, with ACCEPT or REJECT.", "בנפרד, הענן סופר את השיחה. בסוף ה-interval הוא כותב שורה אחת, עם ACCEPT או REJECT."), pkt: "2 111122223333 eni-0a1b2c3d 203.0.113.9 10.0.4.17 51000 443 6 12 4249 ... ACCEPT OK" },
      { go: "f>s", say: b("Flow logs are small, so you keep them for a year: who talked to whom, when and how much. No content.", "flow logs קטנים, ולכן שומרים אותם שנה: מי דיבר עם מי, מתי וכמה. בלי תוכן.") },
      { go: "w>n", drop: true, hot: ["w"], say: b("When the instance hits its bandwidth limit, mirrored packets are dropped first. Production traffic keeps flowing, and the sensor quietly sees less. Alert on sensor packet rates.", "כשה-instance מגיע למגבלת רוחב הפס, ה-packets המשוכפלים נזרקים ראשונים. תעבורת ה-production ממשיכה, וה-sensor רואה פחות בשקט. מתריעים על קצב ה-packets של ה-sensor.") },
      { hot: ["z"], say: b("Everything is TLS: the sensor sees addresses, sizes, timing, the SNI and the client fingerprint, but not the request itself.", "הכול TLS: ה-sensor רואה כתובות, גדלים, תזמון, את ה-SNI ואת טביעת האצבע של ה-client, אבל לא את הבקשה עצמה.") }
    ]
  });
})();
