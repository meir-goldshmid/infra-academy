window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
// Infra ops 2: virtualization in depth, enterprise & distributed storage (Ceph), Ansible hands-on.
(function () {
const t = (en, he) => ({ en, he });

// ---------- shared code snippets (same in both languages) ----------
const PRE_KVM_CHECK = `<pre># 1. Does the CPU expose hardware virtualization? (vmx = Intel VT-x, svm = AMD-V)
$ grep -Ec '(vmx|svm)' /proc/cpuinfo
32
$ lsmod | grep kvm
kvm_intel             409600  4
kvm                  1347584  1 kvm_intel
$ sudo virt-host-validate qemu
  QEMU: Checking for hardware virtualization                 : PASS
  QEMU: Checking if device /dev/kvm exists                   : PASS
  QEMU: Checking for cgroup 'cpu' controller support         : PASS
  QEMU: Checking for secure guest support                    : WARN (Unknown if this platform has Secure Guest support)</pre>`;

const PRE_VIRSH = `<pre># create a VM from an Ubuntu cloud image, virtio disk + NIC, serial console
$ sudo virt-install --name web01 --memory 4096 --vcpus 2 \\
    --disk path=/var/lib/libvirt/images/web01.qcow2,size=20,bus=virtio,backing_store=/var/lib/libvirt/images/noble.img \\
    --network network=default,model=virtio \\
    --os-variant ubuntu24.04 --import --graphics none \\
    --cloud-init user-data=./user-data.yaml

$ virsh list --all
 Id   Name    State
------------------------
 3    web01   running
 -    db01    shut off

$ virsh dominfo web01
Id:             3
Name:           web01
UUID:           6f1c2b0e-3a8d-4d52-9f0a-2b7c1e5d9a41
OS Type:        hvm
State:          running
CPU(s):         2
CPU time:       41.7s
Max memory:     4194304 KiB
Used memory:    4194304 KiB
Persistent:     yes
Autostart:      disable
Managed save:   no
Security model: apparmor</pre>`;

const PRE_NUMA = `<pre>$ lscpu | grep -i numa
NUMA node(s):        2
NUMA node0 CPU(s):   0-15,32-47
NUMA node1 CPU(s):   16-31,48-63

# libvirt domain XML (virsh edit db01): 8 vCPUs pinned to node0, memory strictly from node0
&lt;vcpu placement='static'&gt;8&lt;/vcpu&gt;
&lt;cputune&gt;
  &lt;vcpupin vcpu='0' cpuset='2'/&gt;
  &lt;vcpupin vcpu='1' cpuset='3'/&gt;
  ...
&lt;/cputune&gt;
&lt;numatune&gt;
  &lt;memory mode='strict' nodeset='0'/&gt;
&lt;/numatune&gt;
&lt;memoryBacking&gt;&lt;hugepages/&gt;&lt;/memoryBacking&gt;</pre>`;

const PRE_MIGRATE = `<pre># live-migrate with shared storage (Ceph RBD / NFS / SAN)
$ virsh migrate --live --persistent --undefinesource --verbose \\
    web01 qemu+ssh://kvm02.lab/system
Migration: [100 %]

# no shared storage: copy the disk too (much slower, full disk over the wire)
$ virsh migrate --live --copy-storage-all web01 qemu+ssh://kvm02.lab/system

# watch a running migration: dirty rate vs bandwidth decides if it converges
$ virsh domjobinfo web01
Data processed:   6.120 GiB
Data remaining:   212.000 MiB
Memory bandwidth: 1.100 GiB/s
Dirty rate:       38000 pages/s</pre>`;

const PRE_KUBEVIRT = `<pre>apiVersion: kubevirt.io/v1
kind: VirtualMachine
metadata:
  name: legacy-erp
spec:
  runStrategy: Always
  template:
    spec:
      domain:
        cpu: { cores: 4 }
        memory: { guest: 16Gi }
        devices:
          disks:
            - name: root
              disk: { bus: virtio }
      volumes:
        - name: root
          dataVolume: { name: legacy-erp-root }   # imported by CDI from a qcow2 / VMDK

$ kubectl get vmi
NAME         AGE   PHASE     IP            NODENAME   READY
legacy-erp   3d    Running   10.244.3.17   worker-3   True
$ virtctl console legacy-erp</pre>`;

const PRE_ISCSI = `<pre># on the initiator (client): discover targets on the array's portal (TCP 3260)
$ sudo iscsiadm -m discovery -t sendtargets -p 10.20.0.50:3260
10.20.0.50:3260,1 iqn.2005-10.org.freenas.ctl:db-lun
10.20.1.50:3260,1 iqn.2005-10.org.freenas.ctl:db-lun

# log in (CHAP creds go in /etc/iscsi/iscsid.conf or per node)
$ sudo iscsiadm -m node -T iqn.2005-10.org.freenas.ctl:db-lun --login
$ sudo iscsiadm -m session
tcp: [1] 10.20.0.50:3260,1 iqn.2005-10.org.freenas.ctl:db-lun (non-flash)
tcp: [2] 10.20.1.50:3260,1 iqn.2005-10.org.freenas.ctl:db-lun (non-flash)

# the same LUN now shows up twice (two paths) -&gt; let multipath merge them
$ sudo multipath -ll
mpatha (36589cfc000000a1b2c3d4e5f60718293) dm-2 TrueNAS,iSCSI Disk
size=500G features='0' hwhandler='1 alua' wp=rw
|-+- policy='service-time 0' prio=50 status=active
| \`- 7:0:0:0 sdb 8:16 active ready running
\`-+- policy='service-time 0' prio=10 status=enabled
  \`- 8:0:0:0 sdc 8:32 active ready running
# mount /dev/mapper/mpatha, never /dev/sdb directly</pre>`;

const PRE_CEPH_S = `<pre>$ ceph -s
  cluster:
    id:     a7f64266-0894-4f1e-a635-d0aeaca0e993
    health: HEALTH_WARN
            1 osds down
            Degraded data redundancy: 51234/3145728 objects degraded (1.629%), 41 pgs degraded

  services:
    mon: 3 daemons, quorum mon1,mon2,mon3 (age 3w)
    mgr: mon1(active, since 3w), standbys: mon2
    osd: 24 osds: 23 up (since 4m), 24 in (since 6M)
    rgw: 2 daemons active (2 hosts, 1 zones)

  data:
    pools:   6 pools, 1057 pgs
    objects: 1.05M objects, 3.9 TiB
    usage:   11.8 TiB used, 31.9 TiB / 43.7 TiB avail
    pgs:     51234/3145728 objects degraded (1.629%)
             1016 active+clean
             41   active+undersized+degraded

  io:
    client:   210 MiB/s rd, 85 MiB/s wr, 3.2k op/s rd, 1.9k op/s wr

$ ceph osd tree
ID  CLASS  WEIGHT    TYPE NAME       STATUS  REWEIGHT  PRI-AFF
-1         43.66406  root default
-3         14.55469      host node1
 0    ssd   1.81940          osd.0       up   1.00000  1.00000
 1    ssd   1.81940          osd.1       up   1.00000  1.00000
...
-7         14.55469      host node3
16    ssd   1.81940          osd.16    down   1.00000  1.00000
...</pre>`;

const PRE_ROOK = `<pre>apiVersion: ceph.rook.io/v1
kind: CephCluster
metadata: { name: rook-ceph, namespace: rook-ceph }
spec:
  cephVersion: { image: quay.io/ceph/ceph:v20.2.4 }
  dataDirHostPath: /var/lib/rook
  mon: { count: 3, allowMultiplePerNode: false }
  storage:
    useAllNodes: false
    nodes:
      - name: storage-1
        devices: [ { name: nvme1n1 }, { name: nvme2n1 } ]
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: ceph-block }
provisioner: rook-ceph.rbd.csi.ceph.com
parameters: { clusterID: rook-ceph, pool: replicapool, csi.storage.k8s.io/fstype: ext4 }   # + CSI secret parameters, see the text
reclaimPolicy: Delete
allowVolumeExpansion: true

$ kubectl -n rook-ceph exec deploy/rook-ceph-tools -- ceph status</pre>`;

const PRE_INV = `<pre># inventory/prod.ini (static, INI)
[web]
web01 ansible_host=10.0.1.11
web02 ansible_host=10.0.1.12

[app]
app01 ansible_host=10.0.2.21
app02 ansible_host=10.0.2.22

[prod:children]
web
app

[prod:vars]
ansible_user=ubuntu

# inventory/aws_ec2.yml (dynamic; filename MUST end in aws_ec2.yml)
plugin: amazon.aws.aws_ec2
regions: [eu-west-1]
filters:
  tag:env: prod
  instance-state-name: running
keyed_groups:
  - key: tags.role        # tag role=web  -&gt; group role_web
    prefix: role
hostnames: [private-ip-address]

$ ansible-inventory -i inventory/aws_ec2.yml --graph
@all:
  |--@aws_ec2:
  |  |--10.0.1.11
  |--@role_web:
  |  |--10.0.1.11</pre>`;

const PRE_ADHOC = `<pre>$ ansible web -i inventory/prod.ini -m ansible.builtin.ping
web01 | SUCCESS =&gt; {
    "changed": false,
    "ping": "pong"
}
web02 | UNREACHABLE! =&gt; {
    "changed": false,
    "msg": "Failed to connect to the host via ssh: ssh: connect to host 10.0.1.12 port 22: Connection timed out",
    "unreachable": true
}

$ ansible prod -i inventory/prod.ini -m ansible.builtin.shell -a "uptime" -f 20
$ ansible web -i inventory/prod.ini -b -m ansible.builtin.apt -a "name=htop state=present"
$ ansible web -i inventory/prod.ini -m ansible.builtin.setup -a "filter=ansible_distribution*"</pre>`;

const PRE_PLAYBOOK = `<pre># site.yml
---
- name: Configure nginx web tier
  hosts: web
  become: true
  serial: "25%"              # roll through 25% of hosts at a time
  max_fail_percentage: 10    # abort the rollout if &gt;10% of a batch fails
  vars:
    nginx_worker_connections: 4096
    app_port: 8080
  tasks:
    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Render nginx.conf from template
      ansible.builtin.template:
        src: templates/nginx.conf.j2
        dest: /etc/nginx/nginx.conf
        owner: root
        group: root
        mode: "0644"
        validate: nginx -t -c %s   # a broken config is never written
      notify: Reload nginx

    - name: Ensure nginx is running and enabled at boot
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true

  handlers:
    - name: Reload nginx         # runs once, at the end of the play, only if notified
      ansible.builtin.service:
        name: nginx
        state: reloaded</pre>`;

const PRE_TEMPLATE = `<pre># templates/nginx.conf.j2
# {{ ansible_managed }}
user www-data;
worker_processes auto;
events { worker_connections {{ nginx_worker_connections }}; }
http {
  upstream app {
{% for host in groups['app'] %}
    server {{ hostvars[host]['ansible_host'] }}:{{ app_port }};
{% endfor %}
  }
  server {
    listen 80;
    location / { proxy_pass http://app; }
  }
}</pre>`;

const PRE_RECAP = `<pre>$ ansible-playbook -i inventory/prod.ini site.yml          # first run
PLAY RECAP ****************************************************************
web01 : ok=5  changed=3  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0
web02 : ok=5  changed=3  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0

$ ansible-playbook -i inventory/prod.ini site.yml          # second run: idempotent
web01 : ok=4  changed=0  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0
web02 : ok=4  changed=0  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0</pre>`;

const PRE_IDEMP = `<pre># BAD: always "changed", re-runs every time, can't run in --check
- name: Add repo line
  ansible.builtin.shell: echo "deb http://repo.local stable main" &gt;&gt; /etc/apt/sources.list

# GOOD: module knows the desired state -&gt; "ok" on the second run
- name: Add repo line
  ansible.builtin.lineinfile:
    path: /etc/apt/sources.list
    line: "deb http://repo.local stable main"

# When you must use command: tell Ansible how to judge it
- name: Initialise the database once
  ansible.builtin.command: /opt/app/bin/init-db
  args:
    creates: /var/lib/app/.initialised   # skipped if the file exists

- name: Check cluster health
  ansible.builtin.command: /opt/app/bin/health
  register: health
  changed_when: false                    # read-only command, never "changed"</pre>`;

const PRE_VAULT = `<pre>$ ansible-vault create group_vars/prod/vault.yml          # opens $EDITOR, saves AES256-encrypted
$ head -1 group_vars/prod/vault.yml
$ANSIBLE_VAULT;1.1;AES256
$ ansible-vault encrypt_string 'S3cr3t!' --name db_password
db_password: !vault |
          $ANSIBLE_VAULT;1.1;AES256
          6231386536623463...
$ ansible-playbook site.yml --vault-password-file ~/.vault_pass    # or --ask-vault-pass, or vault IDs

# dry run: what WOULD change, with a unified diff of files/templates
$ ansible-playbook -i inventory/prod.ini site.yml --check --diff --limit web01
--- before: /etc/nginx/nginx.conf
+++ after: /home/me/.ansible/tmp/.../nginx.conf.j2
@@ -3 +3 @@
-events { worker_connections 1024; }
+events { worker_connections 4096; }

$ ansible-playbook site.yml --tags nginx --limit 'web:!web02'
$ ansible-playbook site.yml --list-hosts --list-tasks</pre>`;

const PRE_ROLE = `<pre>roles/nginx/
├── defaults/main.yml     # lowest-precedence defaults (override me)
├── vars/main.yml         # role constants (high precedence)
├── tasks/main.yml
├── handlers/main.yml
├── templates/nginx.conf.j2
├── files/
├── meta/main.yml         # dependencies, supported platforms
└── molecule/default/     # tests

# requirements.yml
collections:
  - name: amazon.aws
    version: "&gt;=9.0.0"
  - name: community.general
roles:
  - name: geerlingguy.docker
    version: 7.4.1

$ ansible-galaxy init roles/nginx
$ ansible-galaxy install -r requirements.yml              # roles and collections
$ ansible-galaxy collection install -r requirements.yml   # collections only
$ cd roles/nginx &amp;&amp; molecule test       # create -&gt; converge -&gt; idempotence -&gt; verify -&gt; destroy</pre>`;

// ======================= LESSON 1: virtualization-deep =======================
INFRA.lessons.push({
  id: "virtualization-deep",
  track: "foundations",
  order: 61,
  icon: "🧱",
  level: 3,
  minutes: 16,
  title: t("Virtualization in Depth: KVM, vSphere, Proxmox & microVMs", "וירטואליזציה לעומק: KVM, vSphere, Proxmox ו-microVMs"),
  tldr: t(
    "Modern virtualization is hardware-assisted: VT-x/AMD-V run guest code natively and EPT translates guest memory in silicon, KVM turns Linux into the hypervisor, QEMU emulates devices (fast only with virtio), and libvirt manages it all. Everything else — overcommit, NUMA pinning, live migration, vMotion, Firecracker, KubeVirt, AWS Nitro — is built on that stack or its VMware/Hyper-V equivalent.",
    "וירטואליזציה מודרנית נשענת על החומרה: VT-x/AMD-V מריצים את קוד ה-guest ישירות על המעבד, EPT מתרגם את הזיכרון של ה-guest בסיליקון, KVM הופך את Linux ל-hypervisor, QEMU מדמה את ההתקנים (ומהיר רק עם virtio), ו-libvirt מנהל את כל זה. כל השאר — overcommit, NUMA pinning, live migration, vMotion, Firecracker, KubeVirt, AWS Nitro — בנוי על ה-stack הזה או על המקבילה שלו ב-VMware/Hyper-V."
  ),
  intro: {
    en: `<p>A database VM is slow. Inside it, nothing explains why: the CPU isn't full, the queries haven't changed, the disk looks idle half the time. Somebody suggests a bigger VM with twice the vCPUs, and after the change it's slower still.</p>
<p>The answer is on the other side of the wall, in the host, where a guest can't look. This lesson opens that side. We'll see how a CPU runs a VM at nearly full speed, which part of the Linux stack does what, how hosts share CPU and memory among VMs, and how a running machine moves to another host. Then we'll use the same ideas to compare platforms and to understand Firecracker, KubeVirt and AWS Nitro. By the end you'll know what to check when a VM is slow for no visible reason.</p>`,
    he: `<p>VM של מסד נתונים איטית. בתוכה שום דבר לא מסביר למה: ה-CPU לא מלא, השאילתות לא השתנו, והדיסק נראה פנוי חצי מהזמן. מישהו מציע VM גדולה יותר, עם פי שניים vCPUs, ואחרי השינוי היא איטית עוד יותר.</p>
<p>התשובה נמצאת בצד השני של הקיר, ב-host, במקום שה-guest לא יכול לראות. השיעור הזה פותח את הצד הזה. נראה איך מעבד מריץ VM כמעט במהירות מלאה, איזה חלק ב-stack של Linux עושה מה, איך hosts מחלקים CPU וזיכרון בין VMs, ואיך מכונה עוברת ל-host אחר תוך כדי ריצה. אחר כך נשתמש באותם רעיונות כדי להשוות פלטפורמות ולהבין את Firecracker, את KubeVirt ואת AWS Nitro. בסוף תדע מה לבדוק כש-VM איטית בלי סיבה נראית לעין.</p>`
  },
  analogy: t(
    "Think of a hotel. The CPU's VT-x is a building designed with hotel rooms built in: guests (VMs) live normally in their rooms and only call the front desk (the hypervisor) for privileged things like changing the locks. EPT is the room-number map built into the elevator, so guests don't need a bellboy to translate every floor. virtio is room service with a menu designed for the hotel, instead of guests pretending to phone an outside restaurant (emulated hardware). Overcommit is selling 130 rooms for 100 beds because not everyone checks in — great until the conference weekend. Live migration is moving a sleeping guest to another hotel without waking him.",
    "תחשוב על מלון. VT-x במעבד זה בניין שתוכנן מראש עם חדרי מלון: האורחים (VMs) חיים בחדרים כרגיל ופונים לקבלה (ה-hypervisor) רק לדברים מיוחסים כמו החלפת מנעול. EPT זו מפת החדרים שמובנית במעלית, כך שאורח לא צריך שליח שיתרגם לו כל קומה. virtio זה room service עם תפריט שנבנה בשביל המלון, במקום שהאורח יעמיד פנים שהוא מתקשר למסעדה בחוץ (חומרה מודמית). Overcommit זה למכור 130 חדרים על 100 מיטות כי לא כולם מגיעים — עובד מצוין עד סוף השבוע של הכנס. Live migration זה להעביר אורח ישן למלון אחר בלי להעיר אותו."
  ),
  sections: [
    {
      h: t("Why a VM is almost as fast as the real machine", "למה VM מהירה כמעט כמו המכונה האמיתית"),
      body: t(
        `<p>The lesson <a href="#/lesson/vms">Virtual machines</a> covered <em>what</em> a hypervisor is. Here we ask <em>how</em> it works, and the first question is why it isn't slow. A guest kernel believes it controls the hardware, and somebody has to stop it from really doing so.</p>
<p>Before 2005-2006 that was hard on x86, because some privileged instructions failed silently instead of trapping to the hypervisor. VMware used <strong>binary translation</strong>, rewriting the guest's kernel code on the fly. Xen used <strong>paravirtualization</strong>, a guest kernel modified in advance. Then the CPU makers added support in hardware, in three parts:</p>
<table><tr><th>Feature</th><th>Intel</th><th>AMD</th><th>What it solves</th></tr>
<tr><td>CPU virtualization</td><td>VT-x (VMX root/non-root, VMCS)</td><td>AMD-V / SVM (VMCB)</td><td>Guest kernel runs natively in "non-root" mode; sensitive instructions cause a <strong>VM exit</strong> to the hypervisor</td></tr>
<tr><td>Second-level address translation</td><td>EPT</td><td>NPT / RVI</td><td>Hardware walks guest-virtual → guest-physical → host-physical. Removes "shadow page tables", which cost 10-50% on memory-heavy workloads</td></tr>
<tr><td>IO virtualization</td><td>VT-d</td><td>AMD-Vi</td><td>IOMMU: safe PCI passthrough (GPUs, NVMe) and SR-IOV NICs straight into a VM</td></tr></table>
<p>The first row is the key idea. The guest's code runs directly on the CPU, and only sensitive instructions cause a <strong>VM exit</strong>, a jump out to the hypervisor. So the cost of virtualization today is mostly those exits (hundreds of nanoseconds to a few microseconds each) and IO.</p>
<p>IO is where you can still lose a lot. If the VM has an emulated Intel e1000 network card, every access to a card register is a VM exit. <strong>virtio-net</strong> doesn't pretend to be real hardware: the guest puts a batch of packets in ring buffers in shared memory (virtqueues) and notifies the host once per batch. Drivers like this, which know they're in a VM, are called paravirtual.</p>
<p>Before you build VMs on a Linux host, check that the CPU offers this support. Look for a number above 0 in the first command and for PASS lines in the last one:</p>
${PRE_KVM_CHECK}
<p>The first command counts the logical CPUs that report <code>vmx</code> (Intel) or <code>svm</code> (AMD). A zero usually means that virtualization is turned off in the BIOS, or that you're already inside a VM. The WARN line only concerns encrypted guests.</p>
<p>You'll often hear hypervisors divided into two types. ESXi, Hyper-V and Xen are clearly <strong>Type 1</strong>, running directly on the hardware. VirtualBox and VMware Workstation are <strong>Type 2</strong>, applications on a desktop OS. KVM is a kernel module that turns Linux itself into the hypervisor, so it counts as Type 1, although every VM is an ordinary <code>qemu-kvm</code> process that you can see in <code>top</code>. And on Windows with Hyper-V enabled (WSL2, Docker Desktop), Windows itself runs as a privileged VM, the "root partition", on top of Hyper-V.</p>
<p>That process is called <code>qemu</code>, not <code>kvm</code>. Who is QEMU, and what does it do here?</p>`,
        `<p>השיעור <a href="#/lesson/vms">מכונות וירטואליות</a> הסביר <em>מה</em> זה hypervisor. כאן נשאל <em>איך</em> הוא עובד, והשאלה הראשונה היא למה הוא לא איטי. ה-kernel של ה-guest בטוח שהוא שולט בחומרה, ומישהו צריך למנוע ממנו לעשות את זה באמת.</p>
<p>לפני 2005-2006 זה היה קשה ב-x86, כי חלק מהפקודות המיוחסות נכשלו בשקט במקום לעשות trap אל ה-hypervisor. VMware השתמשה ב-<strong>binary translation</strong>, כלומר שכתבה את קוד ה-kernel של ה-guest תוך כדי ריצה. Xen השתמש ב-<strong>paravirtualization</strong>, כלומר ב-kernel של guest ששונה מראש. ואז יצרני המעבדים הוסיפו תמיכה בחומרה, בשלושה חלקים:</p>
<table><tr><th>יכולת</th><th>Intel</th><th>AMD</th><th>מה זה פותר</th></tr>
<tr><td>וירטואליזציה של CPU</td><td>VT-x (VMX root/non-root, VMCS)</td><td>AMD-V / SVM (VMCB)</td><td>ה-kernel של ה-guest רץ ישירות במצב non-root; פקודות רגישות גורמות ל-<strong>VM exit</strong> אל ה-hypervisor</td></tr>
<tr><td>תרגום כתובות דו-שלבי</td><td>EPT</td><td>NPT / RVI</td><td>החומרה מתרגמת guest-virtual ← guest-physical ← host-physical. זה העלים את ה-shadow page tables שעלו 10-50% ב-workloads כבדי זיכרון</td></tr>
<tr><td>וירטואליזציה של IO</td><td>VT-d</td><td>AMD-Vi</td><td>IOMMU: PCI passthrough בטוח (GPUs, NVMe) וכרטיסי רשת SR-IOV ישירות לתוך VM</td></tr></table>
<p>השורה הראשונה היא הרעיון המרכזי. הקוד של ה-guest רץ ישירות על המעבד, ורק פקודות רגישות גורמות ל-<strong>VM exit</strong>, קפיצה החוצה אל ה-hypervisor. לכן המחיר של וירטואליזציה היום הוא בעיקר היציאות האלה (מאות ננו-שניות עד כמה מיקרו-שניות לכל אחת) וה-IO.</p>
<p>ב-IO עדיין אפשר להפסיד הרבה. אם ל-VM יש כרטיס רשת מודמה מסוג Intel e1000, כל גישה לרגיסטר של הכרטיס היא VM exit. לעומתו, <strong>virtio-net</strong> לא מתחזה לחומרה אמיתית: ה-guest שם קבוצה של packets ב-ring buffers בזיכרון משותף (virtqueues), ומודיע ל-host פעם אחת לכל batch. לדרייברים כאלה, שיודעים שהם בתוך VM, קוראים paravirtual.</p>
<p>לפני שבונים VMs על host של Linux, בודקים שהמעבד מציע את התמיכה הזאת. חפש מספר גדול מ-0 בפקודה הראשונה, ושורות PASS באחרונה:</p>
${PRE_KVM_CHECK}
<p>הפקודה הראשונה סופרת את המעבדים הלוגיים שמדווחים על <code>vmx</code> (Intel) או <code>svm</code> (AMD). אפס אומר בדרך כלל שהווירטואליזציה כבויה ב-BIOS, או שאתה כבר בתוך VM. שורת ה-WARN נוגעת רק ל-guests מוצפנים.</p>
<p>לעיתים קרובות מחלקים hypervisors לשני סוגים. ESXi, Hyper-V ו-Xen הם בבירור <strong>Type 1</strong>, ורצים ישירות על החומרה. VirtualBox ו-VMware Workstation הם <strong>Type 2</strong>, אפליקציות על מערכת הפעלה של desktop. KVM הוא מודול שהופך את Linux עצמו ל-hypervisor, ולכן הוא נחשב Type 1, למרות שכל VM היא תהליך <code>qemu-kvm</code> רגיל שרואים ב-<code>top</code>. וב-Windows עם Hyper-V פעיל (WSL2, Docker Desktop), Windows עצמו רץ בתור VM מיוחסת, ה-"root partition", מעל Hyper-V.</p>
<p>לתהליך הזה קוראים <code>qemu</code>, לא <code>kvm</code>. מי זה QEMU, ומה הוא עושה כאן?</p>`
      )
    },
    {
      h: t("Four layers that make one Linux VM", "ארבע שכבות שיוצרות VM אחת ב-Linux"),
      body: t(
        `<p>KVM only runs CPU code and maps memory. A computer also needs disks, network cards and firmware, and someone has to remember its configuration. Four parts share the work, and the last column shows where you'll meet each of them:</p>
<table><tr><th>Layer</th><th>Job</th><th>You touch it via</th></tr>
<tr><td><strong>KVM</strong> (kernel, since Linux 2.6.20, 2007)</td><td>Runs vCPUs using VT-x/AMD-V, handles memory via EPT, exposes <code>/dev/kvm</code></td><td>Rarely directly</td></tr>
<tr><td><strong>QEMU</strong> (user space, one process per VM)</td><td>Emulates the machine: BIOS/UEFI (OVMF), disks, NICs, USB; implements virtio backends; does live migration</td><td><code>qemu-system-x86_64</code>, <code>qemu-img</code></td></tr>
<tr><td><strong>libvirt</strong> (<code>libvirtd</code>/<code>virtqemud</code>)</td><td>Stable API + XML definitions of domains, networks, storage pools; used by virsh, virt-manager, OpenStack Nova, oVirt, KubeVirt</td><td><code>virsh</code>, <code>virt-install</code>, virt-manager</td></tr>
<tr><td><strong>virtio</strong></td><td>Paravirtual devices: virtio-blk / virtio-scsi (disk), virtio-net, virtio-balloon, virtio-rng, virtiofs</td><td><code>bus=virtio</code>, <code>model=virtio</code></td></tr></table>
<p>In daily work you talk to libvirt and rarely to anything below it. This session creates a VM from an Ubuntu cloud image and then asks about its state. In the first command, find the two places that say <code>virtio</code>:</p>
${PRE_VIRSH}
<p>The VM has a virtio disk and a virtio network card, so it avoids the emulated devices from the previous section. Its disk is also a thin layer: <code>backing_store</code> points to a shared golden image, and <code>web01.qcow2</code> stores only the changes.</p>
<p>That layering is a feature of the disk format. <strong>qcow2</strong> gives thin provisioning, backing files and internal snapshots. <strong>raw</strong> on LVM or Ceph RBD is simpler and a bit faster.</p>
<p>Linux guests have the virtio drivers in their kernel. <strong>Windows guests don't</strong>, so you attach the <code>virtio-win</code> ISO during installation. Without it the installer can't see a virtio disk at all.</p>
<blockquote>💡 Real world: moving a database VM from emulated IDE and e1000 devices to virtio-scsi and multi-queue virtio-net routinely takes it from ~20k to 100k+ IOPS on the same NVMe backend, with far less CPU spent on VM exits. If a VM "feels slow" on KVM, run <code>lspci</code> inside the guest first and look for emulated devices.</blockquote>
<p>So that's the first check for our slow database. Suppose it passes. The next suspect is the neighbors.</p>`,
        `<p>KVM רק מריץ קוד על ה-CPU וממפה זיכרון. מחשב צריך גם דיסקים, כרטיסי רשת ו-firmware, ומישהו צריך לזכור את הקונפיגורציה שלו. ארבעה חלקים מתחלקים בעבודה, והעמודה האחרונה מראה איפה תפגוש כל אחד מהם:</p>
<table><tr><th>שכבה</th><th>תפקיד</th><th>איך נוגעים בה</th></tr>
<tr><td><strong>KVM</strong> (ב-kernel, מאז Linux 2.6.20, 2007)</td><td>מריץ vCPUs בעזרת VT-x/AMD-V, מנהל זיכרון דרך EPT, חושף את <code>/dev/kvm</code></td><td>כמעט אף פעם ישירות</td></tr>
<tr><td><strong>QEMU</strong> (user space, תהליך אחד לכל VM)</td><td>מדמה את המכונה: BIOS/UEFI (OVMF), דיסקים, כרטיסי רשת, USB; מממש את ה-backends של virtio; מבצע live migration</td><td><code>qemu-system-x86_64</code>, <code>qemu-img</code></td></tr>
<tr><td><strong>libvirt</strong> (<code>libvirtd</code>/<code>virtqemud</code>)</td><td>API יציב והגדרות XML של domains, רשתות ו-storage pools; משמש את virsh, virt-manager, OpenStack Nova, oVirt, KubeVirt</td><td><code>virsh</code>, <code>virt-install</code>, virt-manager</td></tr>
<tr><td><strong>virtio</strong></td><td>התקנים paravirtual: virtio-blk / virtio-scsi (דיסק), virtio-net, virtio-balloon, virtio-rng, virtiofs</td><td><code>bus=virtio</code>, <code>model=virtio</code></td></tr></table>
<p>ביום-יום מדברים עם libvirt, ורק לעיתים רחוקות עם מה שמתחתיו. ה-session הזה יוצר VM מתוך cloud image של Ubuntu, ואז שואל על המצב שלה. בפקודה הראשונה, מצא את שני המקומות שבהם כתוב <code>virtio</code>:</p>
${PRE_VIRSH}
<p>ל-VM יש דיסק virtio וכרטיס רשת virtio, ולכן היא נמנעת מההתקנים המודמים שראינו בחלק הקודם. גם הדיסק שלה הוא שכבה דקה: <code>backing_store</code> מצביע על golden image משותף, והקובץ <code>web01.qcow2</code> שומר רק את השינויים.</p>
<p>השכבות האלה הן יכולת של פורמט הדיסק. <strong>qcow2</strong> נותן thin provisioning, backing files ו-snapshots פנימיים. <strong>raw</strong> על LVM או על Ceph RBD פשוט יותר, וגם קצת מהיר יותר.</p>
<p>ל-guests של Linux יש את הדרייברים של virtio בתוך ה-kernel. <strong>ל-Windows אין</strong>, ולכן מצרפים את ה-ISO של <code>virtio-win</code> בזמן ההתקנה. בלעדיו ה-installer לא רואה דיסק virtio בכלל.</p>
<blockquote>💡 מהשטח: מעבר של VM של מסד נתונים מהתקני IDE ו-e1000 מודמים ל-virtio-scsi ול-virtio-net עם multi-queue מעלה אותה באופן שגרתי מ-20k IOPS בערך ל-100k ויותר על אותו NVMe, והרבה פחות CPU הולך על VM exits. אם VM "מרגישה איטית" על KVM, הרץ קודם <code>lspci</code> בתוך ה-guest וחפש התקנים מודמים.</blockquote>
<p>זאת אם כן הבדיקה הראשונה למסד הנתונים האיטי שלנו. נניח שהיא עברה. החשודים הבאים הם השכנים.</p>`
      )
    },
    {
      h: t("Selling more than the host has", "למכור יותר ממה שיש ל-host"),
      body: t(
        `<p>A vCPU is just a thread on the host. A host with 64 hardware threads can therefore run 256 vCPUs, a ratio of 4:1, as long as they don't all want to work at once. This is <strong>CPU overcommit</strong>. Typical ratios are 3:1-5:1 for general web and VDI, and 1:1 (or pinned CPUs) for databases, telco and anything sensitive to latency.</p>
<p>When there's too much of it, the guest wants CPU and the hypervisor is running someone else. That lost time is called <strong>steal time</strong>, and it's one of the few signs of the host you can see from inside: the <code>%st</code> column in <code>top</code> or <code>vmstat</code>. A sustained value above 5-10% hurts latency. On VMware the matching metric is on the host side, <strong>CPU Ready</strong>, and more than 5% per vCPU is a problem as a rule of thumb.</p>
<p><strong>Memory overcommit</strong> is riskier, because RAM can't be divided in time the way CPU can. When a host runs short, it has several techniques. They're ordered from cheap to painful, so read the last column downwards:</p>
<table><tr><th>Technique</th><th>How</th><th>Catch</th></tr>
<tr><td>Page sharing (KSM on KVM, TPS on ESXi)</td><td>Merge identical pages across VMs</td><td>CPU cost; cross-VM sharing is a side-channel risk, so ESXi disabled inter-VM TPS by default in 2014</td></tr>
<tr><td><strong>Ballooning</strong> (virtio-balloon, VMware Tools vmmemctl)</td><td>A driver inside the guest "inflates" by allocating memory and hands those pages back to the host</td><td>The guest now has less RAM — it may swap or hit its own OOM killer</td></tr>
<tr><td>Compression (ESXi)</td><td>Compress pages before swapping</td><td>CPU, still slower than RAM</td></tr>
<tr><td>Host swapping</td><td>Hypervisor swaps guest RAM to disk</td><td>The guest doesn't know; latency collapses. This is the "everything is slow, nothing in the guest explains it" incident</td></tr></table>
<p>The last row is a perfect description of the VM in our opening: everything is slow and nothing in the guest explains it. Only the host's metrics show the swapping.</p>
<p>There's another trap that has nothing to do with neighbors, and it explains why the bigger VM was slower. A server with 2 sockets has 2 memory domains, called <strong>NUMA</strong> nodes, and reaching the other socket's memory takes roughly 1.3-2x as long as local memory. A 16-vCPU VM that is spread over both sockets, with its memory on the wrong side, can lose 20-30% of its throughput.</p>
<p>So size a big VM to fit inside one NUMA node, then pin its vCPUs and memory there, and use hugepages for databases. First see how the CPUs are divided, then look at how the VM is tied to node 0:</p>
${PRE_NUMA}
<p>The pinned CPUs, 2 and 3, belong to node 0 (0-15 and 32-47), and <code>mode='strict'</code> forbids taking memory from the other node.</p>
<blockquote>⚠️ Production tip: overcommit CPU, and be careful with memory. A sane common policy is CPU up to 4:1 and memory 1:1, or at most ~1.2:1 with ballooning as a safety valve. Never overcommit memory on hosts that run databases or Kubernetes nodes: the kubelet counts on RAM that isn't really there.</blockquote>
<p>If a host is overloaded, the natural fix is to move some VMs away. Can we do that without stopping them?</p>`,
        `<p>vCPU הוא בסך הכול thread על ה-host. לכן host עם 64 threads של חומרה יכול להריץ 256 vCPUs, יחס של 4:1, כל עוד לא כולם רוצים לעבוד באותו רגע. זה <strong>CPU overcommit</strong>. היחסים המקובלים הם בין 3:1 ל-5:1 ל-web כללי ול-VDI, ו-1:1 (או pinning) למסדי נתונים, ל-telco ולכל מה שרגיש ל-latency.</p>
<p>כשמגזימים, ה-guest רוצה CPU וה-hypervisor מריץ מישהו אחר. לזמן האבוד הזה קוראים <strong>steal time</strong>, והוא אחד הסימנים הבודדים ל-host שרואים מבפנים: העמודה <code>%st</code> ב-<code>top</code> או ב-<code>vmstat</code>. ערך קבוע מעל 5-10% פוגע ב-latency. ב-VMware המדד המקביל נמצא בצד ה-host, <strong>CPU Ready</strong>, וככלל אצבע יותר מ-5% לכל vCPU זו בעיה.</p>
<p><strong>Memory overcommit</strong> מסוכן יותר, כי אי אפשר לחלק RAM בזמן כמו שמחלקים CPU. כשל-host חסר זיכרון יש לו כמה טכניקות. הן מסודרות מהזולה לכואבת, ולכן קרא את העמודה האחרונה מלמעלה למטה:</p>
<table><tr><th>טכניקה</th><th>איך</th><th>המלכוד</th></tr>
<tr><td>Page sharing (KSM ב-KVM, TPS ב-ESXi)</td><td>מאחד דפים זהים בין VMs</td><td>עולה CPU; שיתוף בין VMs הוא סיכון side-channel, ולכן ESXi כיבה כברירת מחדל TPS בין VMs ב-2014</td></tr>
<tr><td><strong>Ballooning</strong> (virtio-balloon, vmmemctl של VMware Tools)</td><td>דרייבר בתוך ה-guest "מתנפח": מקצה זיכרון ומחזיר את הדפים ל-host</td><td>ל-guest יש עכשיו פחות RAM — הוא עלול לעשות swap או להפעיל את ה-OOM killer שלו</td></tr>
<tr><td>Compression (ESXi)</td><td>דוחס דפים לפני swap</td><td>עולה CPU, ועדיין איטי מ-RAM</td></tr>
<tr><td>Swap ב-host</td><td>ה-hypervisor מוריד RAM של ה-guest לדיסק</td><td>ה-guest לא יודע על זה; ה-latency קורס. זה האירוע של "הכל איטי ושום דבר בתוך ה-guest לא מסביר את זה"</td></tr></table>
<p>השורה האחרונה מתארת בדיוק את ה-VM מהפתיחה: הכול איטי, ושום דבר בתוך ה-guest לא מסביר את זה. רק המדדים של ה-host מראים את ה-swap.</p>
<p>יש עוד מלכודת, שלא קשורה לשכנים, והיא מסבירה למה ה-VM הגדולה הייתה איטית יותר. לשרת עם 2 sockets יש 2 תחומי זיכרון, שנקראים <strong>NUMA</strong> nodes, וגישה לזיכרון של ה-socket השני לוקחת בערך פי 1.3 עד 2 מגישה לזיכרון מקומי. VM עם 16 vCPUs שמפוזרת על שני ה-sockets, כשהזיכרון שלה בצד הלא נכון, יכולה לאבד 20-30% מה-throughput.</p>
<p>לכן תכנן VM גדולה כך שתיכנס ל-NUMA node אחד, ואז עשה שם pinning ל-vCPUs ולזיכרון, ולמסדי נתונים השתמש ב-hugepages. קודם ראה איך המעבדים מתחלקים, ואז איך ה-VM נקשרת ל-node 0:</p>
${PRE_NUMA}
<p>המעבדים שנבחרו, 2 ו-3, שייכים ל-node 0 (הטווחים 0-15 וגם 32-47), והערך <code>mode='strict'</code> אוסר לקחת זיכרון מה-node השני.</p>
<blockquote>⚠️ טיפ לפרודקשן: עם CPU מותר לעשות overcommit, ועם זיכרון צריך להיזהר. מדיניות שפויה ונפוצה היא CPU עד 4:1 וזיכרון 1:1, או לכל היותר בערך 1.2:1 עם ballooning בתור שסתום ביטחון. לעולם אל תעשה overcommit לזיכרון על hosts שמריצים מסדי נתונים או nodes של Kubernetes: ה-kubelet סומך על RAM שלא באמת קיים.</blockquote>
<p>אם host עמוס מדי, הפתרון הטבעי הוא להעביר ממנו חלק מה-VMs. אפשר לעשות את זה בלי לעצור אותן?</p>`
      )
    },
    {
      h: t("Moving a running VM, and the undo that isn't a backup", "להעביר VM שרצה, וה-undo שהוא לא גיבוי"),
      body: t(
        `<p>Yes. <strong>Live migration</strong> (VMware calls it vMotion) moves a running VM to another host with no reboot. The hard part is the memory, which keeps changing while you copy it. The default algorithm, <strong>pre-copy</strong>, handles that in rounds:</p>
<ol>
<li>Copy all the guest's RAM to the destination while the VM keeps running.</li>
<li>The guest keeps writing, so some pages become <strong>dirty</strong>. Send them again, and repeat. Each round should be smaller than the one before.</li>
<li>When the remainder fits in the allowed downtime (QEMU's default <code>downtime-limit</code> is 300 ms), pause the VM, copy the last pages and the CPU and device state, and resume on the destination. A gratuitous ARP or RARP tells the switches about the new port.</li>
</ol>
<p>Step 2 hides an assumption: that the link is faster than the guest. Take a 64 GB Redis that writes 1 GB/s, over a 10 Gb/s link that carries about 1.1 GB/s. The rounds hardly shrink, and pre-copy may <strong>never converge</strong>. You have three ways out. You can use a faster, dedicated migration network (25-100 Gb/s). You can enable <strong>auto-converge</strong>, which slows down the guest's vCPUs. Or you can use <strong>post-copy</strong>, which switches to the destination immediately and fetches missing pages on demand. That one is quick, but if the network dies midway the VM is lost.</p>
<p>Disks normally stay where they are, on shared storage (SAN, NFS, Ceph RBD, vSAN). Without it you need a storage migration (<code>--copy-storage-all</code>, Storage vMotion), which is much slower. Here are both, and then the command that shows whether a migration will finish. Compare its last two lines:</p>
${PRE_MIGRATE}
<p>The link moves 1.1 GiB/s, while the guest dirties 38,000 pages of 4 KiB per second, about 0.15 GiB/s. This migration will converge.</p>
<p>Moving a VM protects you from planned work on a host. Before a risky upgrade <em>inside</em> the VM people take a snapshot, and here a costly mistake is common. <strong>Snapshots are not backups.</strong> The first two rows of the table say why:</p>
<table><tr><th></th><th>Snapshot</th><th>Backup</th></tr>
<tr><td>Where</td><td>Same datastore, a delta file/overlay on top of the base disk</td><td>Different system, ideally different site/account (3-2-1)</td></tr>
<tr><td>Survives losing the datastore?</td><td>No</td><td>Yes</td></tr>
<tr><td>Cost over time</td><td>Delta grows with every write; long chains slow IO; deleting (consolidating) a huge one causes an IO storm and a stun</td><td>Storage + backup window</td></tr>
<tr><td>Use for</td><td>"Undo" before a risky upgrade, hours to a couple of days</td><td>Recovery from loss, ransomware, corruption</td></tr></table>
<p>Backup tools (Veeam, Proxmox Backup Server, Commvault, Velero for KubeVirt) do use snapshots, but only briefly. They <em>take</em> one to get a consistent point in time, copy it out with changed-block tracking (CBT on VMware, dirty bitmaps on QEMU), and delete it.</p>
<blockquote>⚠️ Production tip: VMware's own guidance is not to keep a snapshot longer than about 72 hours and not to run long chains. The classic outage starts with a backup job that fails to delete its snapshot. The delta grows quietly for weeks, the datastore reaches 100%, and <strong>every VM on it pauses</strong>. Alert on snapshot age.</blockquote>
<p>So far we moved one VM with one command. A company with hundreds of them needs something that decides for itself where each VM runs.</p>`,
        `<p>אפשר. <strong>Live migration</strong> (ב-VMware קוראים לזה vMotion) מעביר VM רצה ל-host אחר בלי reboot. החלק הקשה הוא הזיכרון, שממשיך להשתנות בזמן שמעתיקים אותו. אלגוריתם ברירת המחדל, <strong>pre-copy</strong>, מטפל בזה בסבבים:</p>
<ol>
<li>מעתיקים את כל ה-RAM של ה-guest ליעד בזמן שה-VM ממשיכה לרוץ.</li>
<li>ה-guest ממשיך לכתוב, ולכן חלק מהדפים הופכים ל-<strong>dirty</strong>. שולחים אותם שוב, וחוזרים על זה. כל סבב אמור להיות קטן מהקודם.</li>
<li>כשהשארית נכנסת ב-downtime המותר (ב-QEMU ברירת המחדל של <code>downtime-limit</code> היא 300 ms), עוצרים את ה-VM, מעתיקים את הדפים האחרונים ואת מצב ה-CPU וההתקנים, וממשיכים ביעד. gratuitous ARP או RARP מספר ל-switches על ה-port החדש.</li>
</ol>
<p>בשלב 2 מסתתרת הנחה: שה-link מהיר יותר מה-guest. קח Redis של 64 GB שכותב 1 GB/s, על link של 10 Gb/s שמעביר בערך 1.1 GB/s. הסבבים כמעט לא קטנים, וייתכן שה-pre-copy <strong>לעולם לא יתכנס</strong>. יש שלוש דרכים החוצה. אפשר להשתמש ברשת migration ייעודית ומהירה יותר (25-100 Gb/s). אפשר להפעיל <strong>auto-converge</strong>, שמאט את ה-vCPUs של ה-guest. ואפשר להשתמש ב-<strong>post-copy</strong>, שעובר ליעד מיד ומושך דפים חסרים לפי דרישה. זה מהיר, אבל אם הרשת נופלת באמצע ה-VM אבודה.</p>
<p>הדיסקים בדרך כלל נשארים במקומם, על storage משותף (SAN, NFS, Ceph RBD או vSAN). בלעדיו צריך storage migration (<code>--copy-storage-all</code>, או Storage vMotion), שאיטי בהרבה. הנה שתי האפשרויות, ואחריהן הפקודה שמראה אם migration יסתיים. השווה את שתי השורות האחרונות שלה:</p>
${PRE_MIGRATE}
<p>ה-link מעביר 1.1 GiB/s, וה-guest מלכלך 38,000 דפים של 4 KiB בשנייה, כלומר בערך 0.15 GiB/s. ה-migration הזה יתכנס.</p>
<p>העברה של VM מגינה עליך בזמן עבודה מתוכננת על host. לפני שדרוג מסוכן <em>בתוך</em> ה-VM אנשים לוקחים snapshot, וכאן נפוצה טעות יקרה. <strong>Snapshots הם לא גיבויים.</strong> שתי השורות הראשונות בטבלה מסבירות למה:</p>
<table><tr><th></th><th>Snapshot</th><th>גיבוי</th></tr>
<tr><td>איפה</td><td>על אותו datastore, קובץ delta או overlay מעל דיסק הבסיס</td><td>מערכת אחרת, רצוי אתר או חשבון אחר (3-2-1)</td></tr>
<tr><td>שורד אובדן של ה-datastore?</td><td>לא</td><td>כן</td></tr>
<tr><td>עלות לאורך זמן</td><td>ה-delta גדל עם כל כתיבה; שרשראות ארוכות מאטות IO; מחיקה (consolidation) של snapshot ענק גורמת לסערת IO ול-stun</td><td>אחסון וחלון גיבוי</td></tr>
<tr><td>משמש ל</td><td>"Undo" לפני שדרוג מסוכן, לשעות עד יומיים</td><td>שחזור מאובדן, ransomware, השחתת נתונים</td></tr></table>
<p>כלי גיבוי (Veeam, Proxmox Backup Server, Commvault וגם Velero ל-KubeVirt) כן משתמשים ב-snapshots, אבל רק לרגע. הם <em>לוקחים</em> אחד כדי לקבל נקודת זמן עקבית, מעתיקים אותו החוצה בעזרת changed-block tracking (CBT ב-VMware, dirty bitmaps ב-QEMU), ומוחקים אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: ההנחיה של VMware עצמה היא לא להחזיק snapshot יותר מ-72 שעות בערך, ולא להריץ שרשראות ארוכות. התקלה הקלאסית מתחילה ב-job של גיבוי שלא מצליח למחוק את ה-snapshot שלו. ה-delta גדל בשקט במשך שבועות, ה-datastore מגיע ל-100%, ו<strong>כל ה-VMs עליו נעצרות</strong>. הגדר התראה על הגיל של snapshots.</blockquote>
<p>עד עכשיו העברנו VM אחת בפקודה אחת. חברה עם מאות כאלה צריכה משהו שמחליט לבד איפה כל VM תרוץ.</p>`
      )
    },
    {
      h: t("Choosing a platform, and why so many are choosing again", "לבחור פלטפורמה, ולמה כל כך הרבה בוחרים מחדש"),
      body: t(
        `<p>In many companies that something is <strong>VMware vSphere</strong>: <strong>ESXi</strong>, the hypervisor on each host, plus <strong>vCenter</strong>, the server that manages them as a cluster. The names of its cluster features have become the vocabulary of the field, so it's worth knowing them:</p>
<ul>
<li><strong>vMotion</strong> is live migration, and Storage vMotion moves the disks.</li>
<li><strong>DRS</strong> (Distributed Resource Scheduler) places VMs and rebalances them by load, following affinity and anti-affinity rules.</li>
<li><strong>HA</strong> restarts the VMs of a dead host on the surviving ones. It is a restart, so expect minutes of downtime. It recognizes an isolated host by heartbeats over the network and on the datastore.</li>
<li><strong>FT</strong> runs a shadow VM in lock-step, with zero downtime and a limited number of vCPUs.</li>
<li><strong>vSAN</strong> provides storage from the hosts' own disks (HCI), and <strong>NSX</strong> provides the network.</li>
</ul>
<p>The main alternatives offer similar pieces under other names. Compare especially the row about balancing and the one about licensing:</p>
<table><tr><th></th><th>VMware vSphere</th><th>Proxmox VE</th><th>Microsoft Hyper-V</th><th>Nutanix AHV</th></tr>
<tr><td>Hypervisor</td><td>ESXi (proprietary)</td><td>KVM + LXC on Debian</td><td>Hyper-V (Windows Server / Azure Local)</td><td>AHV (KVM-based)</td></tr>
<tr><td>Management</td><td>vCenter</td><td>Built-in web UI, any node, corosync cluster</td><td>Failover Cluster Manager, SCVMM, Windows Admin Center</td><td>Prism</td></tr>
<tr><td>Live migration / auto-balance</td><td>vMotion / DRS</td><td>Yes / CRS, since version 9.2 (2026), for HA-managed guests</td><td>Live Migration / SCVMM dynamic optimization</td><td>Yes / ADS</td></tr>
<tr><td>Storage</td><td>VMFS on SAN, NFS, vSAN</td><td>ZFS, LVM, Ceph built in, NFS/iSCSI</td><td>CSV on SAN, Storage Spaces Direct</td><td>Built-in distributed storage (HCI)</td></tr>
<tr><td>Licensing</td><td>Per-core subscription (bundles)</td><td>Free (AGPL); paid support subscription per socket</td><td>Windows Server Datacenter licensing</td><td>Subscription, sold with HCI</td></tr></table>
<p>Licensing is the reason this comparison is on so many desks. Broadcom closed its acquisition of VMware in November 2023. Since then it stopped selling perpetual licenses and renewing support for them, and moved to <strong>subscription-only, per-core</strong> licensing with a minimum of 16 cores per CPU. It also collapsed most of the catalog into a few bundles (VMware Cloud Foundation, vSphere Foundation) and reshuffled the partner program. Free ESXi was discontinued in early 2024, and a limited free edition returned later.</p>
<p>Many customers publicly reported renewals at several times their previous cost, though the impact varies widely by contract. As a result, many organizations are evaluating or moving to <strong>Proxmox VE, Hyper-V, Nutanix AHV, OpenShift Virtualization (KubeVirt)</strong> or the public cloud. Large enterprises that depend deeply on vSphere (NSX, vSAN, SRM, tooling) often renegotiate and stay while they plan an exit over several years. Check the current terms before you quote numbers, because they keep changing.</p>
<blockquote>💡 Real world: in a move from VMware to Proxmox the hypervisor is rarely the hard part. The work is in converting VMDKs (<code>qemu-img convert -f vmdk -O qcow2</code>, or Proxmox's import wizard), replacing VMware Tools with qemu-guest-agent, injecting virtio drivers into Windows <em>before</em> the move, rebuilding NSX firewall rules, and replacing backup and monitoring integrations.</blockquote>
<p>One name in that list is different from the others. KubeVirt runs VMs inside Kubernetes, and it belongs to a newer family of uses for the same technology.</p>`,
        `<p>בהרבה חברות המשהו הזה הוא <strong>VMware vSphere</strong>: ה-hypervisor שעל כל host, <strong>ESXi</strong>, ועוד <strong>vCenter</strong>, השרת שמנהל אותם בתור cluster. השמות של יכולות ה-cluster שלו הפכו לשפה של התחום, ולכן כדאי להכיר אותם:</p>
<ul>
<li><strong>vMotion</strong> הוא live migration, ו-Storage vMotion מעביר את הדיסקים.</li>
<li><strong>DRS</strong> (Distributed Resource Scheduler) ממקם VMs ומאזן אותן לפי עומס, תוך שמירה על חוקי affinity ו-anti-affinity.</li>
<li><strong>HA</strong> מפעיל מחדש את ה-VMs של host מת על ה-hosts ששרדו. זה restart, ולכן צפה לכמה דקות של downtime. הוא מזהה host מבודד לפי heartbeats ברשת ועל ה-datastore.</li>
<li><strong>FT</strong> מריץ VM צל ב-lock-step, עם אפס downtime ועם מספר מוגבל של vCPUs.</li>
<li><strong>vSAN</strong> נותן אחסון מהדיסקים של ה-hosts עצמם (HCI), ו-<strong>NSX</strong> נותן את הרשת.</li>
</ul>
<p>החלופות העיקריות מציעות חלקים דומים בשמות אחרים. השווה במיוחד את השורה על האיזון ואת השורה על הרישוי:</p>
<table><tr><th></th><th>VMware vSphere</th><th>Proxmox VE</th><th>Microsoft Hyper-V</th><th>Nutanix AHV</th></tr>
<tr><td>Hypervisor</td><td>ESXi (קנייני)</td><td>KVM + LXC על Debian</td><td>Hyper-V (Windows Server / Azure Local)</td><td>AHV (מבוסס KVM)</td></tr>
<tr><td>ניהול</td><td>vCenter</td><td>Web UI מובנה מכל node, cluster על corosync</td><td>Failover Cluster Manager, SCVMM, Windows Admin Center</td><td>Prism</td></tr>
<tr><td>Live migration / איזון אוטומטי</td><td>vMotion / DRS</td><td>כן / CRS, מגרסה 9.2 (2026), ל-guests שמנוהלים ב-HA</td><td>Live Migration / dynamic optimization של SCVMM</td><td>כן / ADS</td></tr>
<tr><td>אחסון</td><td>VMFS על SAN, NFS, vSAN</td><td>ZFS, LVM, Ceph מובנה, NFS/iSCSI</td><td>CSV על SAN, Storage Spaces Direct</td><td>אחסון מבוזר מובנה (HCI)</td></tr>
<tr><td>רישוי</td><td>מנוי לפי core (חבילות)</td><td>חינם (AGPL); מנוי תמיכה בתשלום לפי socket</td><td>רישוי Windows Server Datacenter</td><td>מנוי, נמכר עם HCI</td></tr></table>
<p>הרישוי הוא הסיבה לכך שההשוואה הזאת נמצאת על כל כך הרבה שולחנות. Broadcom השלימה את רכישת VMware בנובמבר 2023. מאז היא הפסיקה למכור רישיונות perpetual ולחדש להם תמיכה, ועברה לרישוי של <strong>מנוי בלבד, לפי core</strong>, עם מינימום של 16 cores לכל CPU. היא גם כיווצה את רוב הקטלוג לכמה חבילות (VMware Cloud Foundation, vSphere Foundation) וטלטלה את תוכנית השותפים. ה-ESXi החינמי הופסק בתחילת 2024, ומאוחר יותר חזרה גרסה חינמית מוגבלת.</p>
<p>הרבה לקוחות דיווחו בפומבי על חידושים שעלו פי כמה מהמחיר הקודם, אבל ההשפעה משתנה מאוד בין חוזים. התוצאה היא שארגונים רבים בודקים או עוברים ל-<strong>Proxmox VE, Hyper-V, Nutanix AHV, OpenShift Virtualization (KubeVirt)</strong> או לענן הציבורי. ארגונים גדולים שתלויים עמוק ב-vSphere (NSX, vSAN, SRM וכלים מסביב) לרוב מתמקחים ונשארים, ובמקביל מתכננים יציאה על פני כמה שנים. בדוק את התנאים העדכניים לפני שאתה מצטט מספרים, כי הם ממשיכים להשתנות.</p>
<blockquote>💡 מהשטח: במעבר מ-VMware ל-Proxmox, ה-hypervisor הוא כמעט אף פעם לא החלק הקשה. העבודה היא בהמרת VMDKs (<code>qemu-img convert -f vmdk -O qcow2</code>, או ה-import wizard של Proxmox), בהחלפת VMware Tools ב-qemu-guest-agent, בהזרקת דרייברים של virtio ל-Windows <em>לפני</em> המעבר, בבנייה מחדש של חוקי ה-firewall של NSX, ובהחלפת האינטגרציות של הגיבוי וה-monitoring.</blockquote>
<p>שם אחד ברשימה הזאת שונה מהאחרים. KubeVirt מריץ VMs בתוך Kubernetes, והוא שייך למשפחה חדשה יותר של שימושים באותה טכנולוגיה.</p>`
      )
    },
    {
      h: t("VMs inside VMs, inside Pods, and under your cloud", "VMs בתוך VMs, בתוך Pods ומתחת לענן שלך"),
      body: t(
        `<p>The simplest of these uses is <strong>nested virtualization</strong>, a hypervisor inside a VM. You need it for labs, for CI that builds VM images, for Android emulators, or to run Firecracker in a cloud VM. On KVM check that <code>cat /sys/module/kvm_intel/parameters/nested</code> returns <code>Y</code>, and give the first-level guest the <code>host-passthrough</code> CPU mode. Workloads with many exits pay a real performance price.</p>
<p>In the cloud, support depends on the instance. GCP and Azure support it on many sizes (v3 and later in Azure). On AWS it used to require <code>.metal</code> instances. Now it can also be enabled on regular Intel instances of recent families, such as M7i and M8i. Check the current list for your family.</p>
<p><strong>microVMs</strong> go in the opposite direction and strip the VM down. <strong>Firecracker</strong> (AWS, written in Rust) is a minimal program on top of KVM: no BIOS, no PCI bus by default, just virtio-net, virtio-block, a serial console and a few more devices. It boots in ~125 ms with less than 5 MiB of overhead per microVM, and it runs AWS Lambda and Fargate.</p>
<p>Cloud Hypervisor and Kata Containers use the same idea to give each container or Pod its own kernel, as described in <a href="#/lesson/container-runtimes-oci">container runtimes</a>. You get the isolation of a VM at nearly the speed of a container, and give up live migration and most devices.</p>
<p><strong>KubeVirt</strong> makes a VM a Kubernetes object. Each <code>VirtualMachine</code> runs inside a <code>virt-launcher</code> Pod that contains libvirt and QEMU/KVM, exactly the stack from section 2. Its disks are PVCs, imported by a component called CDI, and it uses the Pod network or Multus. In the manifest, look for the familiar parts: cores, memory, and a virtio disk.</p>
${PRE_KUBEVIRT}
<p>The VM has a phase, an IP and a node, like any Pod, and <code>virtctl console</code> opens its serial console. KubeVirt is the engine of OpenShift Virtualization and a common landing zone for VMware exits: one platform for the containers and for the VMs you can't containerize yet.</p>
<p>Finally, the VMs you probably use every day. <strong>AWS Nitro</strong> (since 2017, with C5) moved networking (ENA), EBS, instance storage, monitoring and security into dedicated cards and a security chip. What's left on the host is a thin KVM-based <strong>Nitro Hypervisor</strong> that does little more than CPU and memory. So nearly all of the host goes to customers, performance is close to bare metal, and <code>.metal</code> instances are the same hardware with no hypervisor at all.</p>
<p>Older AWS generations ran on Xen. <strong>GCP</strong> uses KVM with its own hardened VMM, and <strong>Azure</strong> uses a hypervisor derived from Hyper-V with offload to FPGAs and DPUs (Azure Boost).</p>
<blockquote>💡 Real world: when your EC2 disk shows up as <code>/dev/nvme1n1</code> and not as <code>/dev/xvdf</code>, that's Nitro, whose card presents EBS as an NVMe device. Make sure custom AMIs have the NVMe driver, and use <code>ebsnvme-id</code> or the device symlinks to map volumes reliably.</blockquote>
<p>Back to the slow database VM. You now have an order of checks: emulated devices with <code>lspci</code>, steal time with <code>vmstat</code>, then on the host ballooning, swapping and the NUMA layout. The bigger VM was slower because it no longer fitted in one NUMA node, or waited longer for the host to schedule it. Remember the short version: overcommit CPU, respect RAM, keep a big VM in one NUMA node, and never call a snapshot a backup. The shared storage that live migration relies on is the subject of <a href="#/lesson/distributed-storage-ceph">distributed storage and Ceph</a>.</p>`,
        `<p>הפשוט מבין השימושים האלה הוא <strong>nested virtualization</strong>, כלומר hypervisor בתוך VM. צריך אותו למעבדות, ל-CI שבונה images של VMs, לאמולטורים של Android, או כדי להריץ Firecracker בתוך VM בענן. ב-KVM בדוק ש-<code>cat /sys/module/kvm_intel/parameters/nested</code> מחזיר <code>Y</code>, ותן ל-guest ברמה הראשונה CPU mode של <code>host-passthrough</code>. workloads עם הרבה exits משלמים על זה בביצועים.</p>
<p>בענן התמיכה תלויה ב-instance. GCP ו-Azure תומכים בהרבה גדלים (ב-Azure מ-v3 ומעלה). ב-AWS היה צריך בעבר instances מסוג <code>.metal</code>. היום אפשר להפעיל את זה גם ב-instances רגילים של Intel ממשפחות חדשות, למשל M7i או M8i. בדוק את הרשימה העדכנית למשפחה שלך.</p>
<p><strong>microVMs</strong> הולכים בכיוון ההפוך ומפשיטים את ה-VM. <strong>Firecracker</strong> (של AWS, כתוב ב-Rust) הוא תוכנה מינימלית מעל KVM: בלי BIOS, כברירת מחדל בלי PCI, רק virtio-net, virtio-block, serial console ועוד כמה התקנים. הוא עולה בערך ב-125 ms, עם overhead של פחות מ-5 MiB לכל microVM, והוא מריץ את AWS Lambda ואת Fargate.</p>
<p>Cloud Hypervisor ו-Kata Containers משתמשים באותו רעיון כדי לתת לכל container או Pod את ה-kernel שלו, כמו שמתואר בשיעור על <a href="#/lesson/container-runtimes-oci">container runtimes</a>. מקבלים בידוד של VM כמעט במהירות של container, ומוותרים על live migration ועל רוב ההתקנים.</p>
<p><strong>KubeVirt</strong> הופך VM לאובייקט של Kubernetes. כל <code>VirtualMachine</code> רצה בתוך Pod של <code>virt-launcher</code>, שמכיל libvirt ו-QEMU/KVM, בדיוק ה-stack מחלק 2. הדיסקים שלה הם PVCs, שרכיב בשם CDI מייבא, והיא משתמשת ברשת של ה-Pods או ב-Multus. ב-manifest חפש את החלקים המוכרים: cores, זיכרון ודיסק virtio.</p>
${PRE_KUBEVIRT}
<p>ל-VM יש phase, כתובת IP ו-node, כמו לכל Pod, ו-<code>virtctl console</code> פותח את ה-serial console שלה. KubeVirt הוא המנוע של OpenShift Virtualization, ויעד נחיתה נפוץ ליציאה מ-VMware: פלטפורמה אחת גם ל-containers וגם ל-VMs שעוד אי אפשר להפוך ל-containers.</p>
<p>ולסיום, ה-VMs שאתה כנראה משתמש בהן כל יום. <strong>AWS Nitro</strong> (מאז 2017, עם C5) העביר את הרשת (ENA), את EBS, את ה-instance storage, את ה-monitoring ואת האבטחה לכרטיסים ייעודיים ולשבב אבטחה. על ה-host נשאר <strong>Nitro Hypervisor</strong> דק, מבוסס KVM, שמטפל כמעט רק ב-CPU ובזיכרון. לכן כמעט כל ה-host הולך ללקוחות, הביצועים קרובים ל-bare metal, ו-instances מסוג <code>.metal</code> הם אותה חומרה בלי hypervisor בכלל.</p>
<p>דורות ישנים של AWS רצו על Xen. <strong>GCP</strong> משתמש ב-KVM עם VMM מוקשח משלו, ו-<strong>Azure</strong> משתמש ב-hypervisor שנגזר מ-Hyper-V, עם offload ל-FPGAs ול-DPUs (Azure Boost).</p>
<blockquote>💡 מהשטח: כשהדיסק של ה-EC2 שלך מופיע בתור <code>/dev/nvme1n1</code> ולא בתור <code>/dev/xvdf</code>, זה Nitro: הכרטיס שלו מציג את EBS כהתקן NVMe. ודא שב-AMIs מותאמים יש דרייבר NVMe, והשתמש ב-<code>ebsnvme-id</code> או ב-symlinks של ההתקנים כדי למפות volumes בצורה אמינה.</blockquote>
<p>נחזור ל-VM האיטית של מסד הנתונים. עכשיו יש לך סדר בדיקות: התקנים מודמים עם <code>lspci</code>, אחר כך steal time עם <code>vmstat</code>, ואז ב-host את ה-ballooning, את ה-swap ואת מבנה ה-NUMA. ה-VM הגדולה הייתה איטית יותר כי היא כבר לא נכנסה ל-NUMA node אחד, או כי חיכתה יותר זמן שה-host יתזמן אותה. זכור את הגרסה הקצרה: overcommit ל-CPU, כבוד ל-RAM, VM גדולה נשארת ב-NUMA node אחד, ו-snapshot הוא אף פעם לא גיבוי. ה-storage המשותף ש-live migration נשען עליו הוא הנושא של השיעור על <a href="#/lesson/distributed-storage-ceph">אחסון מבוזר ו-Ceph</a>.</p>`
      )
    }
  ],
  diagram: "  guest apps            guest apps\n  guest kernel (virtio) guest kernel (virtio)\n        |  VM exit / virtqueue kick |\n  +--------------------------------------+\n  | QEMU process (devices)  QEMU process |   <- libvirt / virsh / KubeVirt\n  +--------------------------------------+\n  | Linux kernel + KVM module (/dev/kvm) |\n  +--------------------------------------+\n  | CPU: VT-x/AMD-V + EPT/NPT + VT-d     |\n\nlive migration (pre-copy): copy RAM -> resend dirty pages x N -> pause ~100-300 ms -> resume on host B",
  handsOn: [
    { cmd: "grep -Ec '(vmx|svm)' /proc/cpuinfo && sudo virt-host-validate qemu", what: t("Confirm the CPU exposes VT-x/AMD-V and the host is ready for KVM.", "לוודא שהמעבד חושף VT-x/AMD-V ושה-host מוכן ל-KVM.") },
    { cmd: "virsh list --all && virsh dominfo web01 && virsh vcpuinfo web01", what: t("See VMs, their memory/vCPU config and which physical CPUs each vCPU runs on.", "לראות את ה-VMs, את הגדרות הזיכרון וה-vCPU שלהן, ועל איזה CPU פיזי רץ כל vCPU.") },
    { cmd: "vmstat 1 5   # inside a guest: watch the 'st' column", what: t("Measure steal time: CPU the guest wanted but the hypervisor gave to another VM.", "למדוד steal time: זמן CPU שה-guest רצה וה-hypervisor נתן ל-VM אחרת.") },
    { cmd: "virsh migrate --live --persistent --undefinesource web01 qemu+ssh://kvm02/system --verbose", what: t("Live-migrate a VM between two KVM hosts that share storage.", "לבצע live migration ל-VM בין שני hosts של KVM שחולקים storage.") },
    { cmd: "cat /sys/module/kvm_intel/parameters/nested; lscpu | grep -i numa", what: t("Check nested virtualization support and the NUMA layout before sizing big VMs.", "לבדוק תמיכה ב-nested virtualization ואת מבנה ה-NUMA לפני שמתכננים VMs גדולות.") }
  ],
  mnemonic: t(
    "\"KQLV\": KVM runs it, QEMU fakes the hardware, Libvirt manages it, Virtio makes it fast. And: overcommit CPU, respect RAM, pin NUMA, snapshots aren't backups.",
    "\"KQLV\": KVM מריץ, QEMU מזייף את החומרה, Libvirt מנהל, Virtio מאיץ. ובנוסף: overcommit ל-CPU, כבוד ל-RAM, pinning ל-NUMA, ו-snapshot זה לא גיבוי."
  ),
  pitfalls: [
    t("Using emulated devices (IDE, e1000, rtl8139) because the template defaulted to them — IO throughput can be 3-5x lower than virtio and CPU burns on VM exits.", "שימוש בהתקנים מודמים (IDE, e1000, rtl8139) כי זה מה שהיה ב-template — ה-throughput של IO יכול להיות נמוך פי 3-5 מ-virtio, וה-CPU נשרף על VM exits."),
    t("Memory overcommit on hosts running databases or Kubernetes nodes: ballooning and host swap make latency unpredictable and trigger OOM kills that look random from inside the guest.", "Memory overcommit על hosts שמריצים מסדי נתונים או nodes של Kubernetes: ballooning ו-swap ב-host הופכים את ה-latency ללא צפוי וגורמים ל-OOM kills שנראים אקראיים מתוך ה-guest."),
    t("Treating VM snapshots as backups and leaving them for weeks: the delta fills the datastore, every VM on it pauses, and consolidation causes an IO storm.", "להתייחס ל-snapshots של VM כגיבויים ולהשאיר אותם שבועות: ה-delta ממלא את ה-datastore, כל ה-VMs עליו נעצרות, וה-consolidation גורם לסערת IO."),
    t("Assuming HA means zero downtime: vSphere HA and Proxmox HA restart VMs after a host failure (minutes), they don't keep them running; that's FT or application-level redundancy.", "להניח ש-HA אומר אפס downtime: HA של vSphere ושל Proxmox מפעיל מחדש VMs אחרי נפילת host (דקות), הוא לא משאיר אותן רצות; בשביל זה יש FT או יתירות ברמת האפליקציה.")
  ],
  interview: [
    { q: t("A VM's live migration has been running for 20 minutes and never finishes. What's happening and what do you do?", "Live migration של VM רץ כבר 20 דקות ולא מסתיים. מה קורה ומה אתה עושה?"),
      a: t("Pre-copy isn't converging: the guest dirties pages faster than the migration link can send them (e.g. a busy in-memory DB on 10 Gb/s). Check virsh domjobinfo for dirty rate vs bandwidth. Options: move it at a quieter time, use a faster dedicated migration network, enable auto-converge to throttle the guest's vCPUs, raise the allowed downtime, or switch to post-copy (accepting that a network failure mid-migration loses the VM).", "ה-pre-copy לא מתכנס: ה-guest מלכלך דפים מהר יותר ממה שהלינק מעביר (למשל DB בזיכרון שעמוס, על 10 Gb/s). בודקים ב-virsh domjobinfo את ה-dirty rate מול ה-bandwidth. אפשרויות: להעביר בשעה שקטה, רשת migration ייעודית ומהירה יותר, להפעיל auto-converge שמאט את ה-vCPUs של ה-guest, להגדיל את ה-downtime המותר, או לעבור ל-post-copy (ולקבל שנפילת רשת באמצע מאבדת את ה-VM).") },
    { q: t("Your company wants to leave VMware after a big renewal quote. How do you plan it?", "החברה רוצה לעזוב את VMware אחרי הצעת חידוש גבוהה. איך אתה מתכנן את זה?"),
      a: t("Inventory first: VM count, OS mix, which vSphere features are really used (DRS, vSAN, NSX micro-segmentation, SRM, FT), backup and monitoring integrations. Pick targets per workload class: Proxmox/Hyper-V/Nutanix for classic VMs, KubeVirt/OpenShift Virtualization where a Kubernetes platform exists, refactor or move to cloud where it makes sense. Pilot with low-risk VMs, script conversions (VMDK to qcow2/raw, virtio drivers pre-installed, guest agents), rebuild network policy and DR, migrate in waves with rollback, and negotiate a shorter bridging renewal to avoid a forced big-bang.", "קודם inventory: כמה VMs, תמהיל מערכות הפעלה, באילו יכולות של vSphere באמת משתמשים (DRS, vSAN, micro-segmentation של NSX, SRM, FT), ואינטגרציות של גיבוי ו-monitoring. בוחרים יעד לכל סוג workload: Proxmox/Hyper-V/Nutanix ל-VMs קלאסיות, KubeVirt/OpenShift Virtualization איפה שיש פלטפורמת Kubernetes, ו-refactor או מעבר לענן איפה שזה הגיוני. Pilot על VMs בסיכון נמוך, סקריפטים להמרות (VMDK ל-qcow2/raw, דרייברים של virtio מותקנים מראש, guest agents), בנייה מחדש של מדיניות רשת ו-DR, מיגרציה בגלים עם rollback, ומשא ומתן על חידוש גישור קצר כדי לא להיגרר ל-big-bang.") },
    { q: t("Why can a 16-vCPU VM run slower than an 8-vCPU VM on the same host?", "למה VM עם 16 vCPUs יכולה לרוץ לאט יותר מ-VM עם 8 vCPUs על אותו host?"),
      a: t("NUMA and scheduling. If 16 vCPUs don't fit in one NUMA node, vCPUs and memory span sockets and many accesses become remote (1.3-2x latency). On an overcommitted host, a wide VM also waits longer to get all its vCPUs scheduled (high steal / CPU Ready). Right-size to fit a NUMA node, pin vCPUs and memory, and use hugepages for databases.", "NUMA ותזמון. אם 16 vCPUs לא נכנסים ב-NUMA node אחד, ה-vCPUs והזיכרון מתפרסים על sockets והרבה גישות נהיות מרוחקות (latency פי 1.3-2). על host עם overcommit, VM רחבה גם מחכה יותר זמן עד שכל ה-vCPUs שלה מתוזמנים (steal או CPU Ready גבוהים). מתאימים את הגודל ל-NUMA node, עושים pinning ל-vCPUs ולזיכרון, ומשתמשים ב-hugepages למסדי נתונים.") }
  ],
  quiz: [
    { q: t("What does EPT (Intel) / NPT (AMD) do?", "מה EPT (Intel) / NPT (AMD) עושה?"),
      options: [
        t("Encrypts guest memory so the host can't read it", "מצפין את הזיכרון של ה-guest כך שה-host לא יכול לקרוא אותו"),
        t("Translates guest-physical to host-physical addresses in hardware, replacing shadow page tables", "מתרגם בחומרה כתובות guest-physical ל-host-physical, במקום shadow page tables"),
        t("Lets a VM access a PCI device directly", "מאפשר ל-VM לגשת ישירות להתקן PCI"),
        t("Copies dirty pages during live migration", "מעתיק דפים מלוכלכים בזמן live migration")
      ], answer: 1,
      explain: t("EPT/NPT is second-level address translation: the MMU walks both the guest's and the hypervisor's page tables, so the hypervisor no longer maintains shadow page tables. Direct PCI access is VT-d/IOMMU; memory encryption is SEV/TDX.", "EPT/NPT הוא תרגום כתובות דו-שלבי: ה-MMU עובר גם על ה-page tables של ה-guest וגם על של ה-hypervisor, כך שה-hypervisor כבר לא מתחזק shadow page tables. גישה ישירה ל-PCI זה VT-d/IOMMU; הצפנת זיכרון זה SEV/TDX.") },
    { q: t("Inside a VM, top shows 25% in the 'st' column. What does that mean?", "בתוך VM, top מראה 25% בעמודת 'st'. מה זה אומר?"),
      options: [
        t("The disk is slow (storage time)", "הדיסק איטי (storage time)"),
        t("The guest kernel is stuck in system calls", "ה-kernel של ה-guest תקוע ב-system calls"),
        t("The vCPU wanted to run but the hypervisor ran other VMs — the host is CPU-overcommitted", "ה-vCPU רצה לרוץ אבל ה-hypervisor הריץ VMs אחרות — יש overcommit של CPU ב-host"),
        t("The VM is being live-migrated", "ה-VM נמצאת ב-live migration")
      ], answer: 2,
      explain: t("Steal time is CPU time stolen by the hypervisor for other guests. 25% is severe: move the VM, reduce the host's vCPU:pCPU ratio, or right-size noisy neighbors.", "Steal time הוא זמן CPU שה-hypervisor 'גנב' בשביל guests אחרים. 25% זה חמור: להעביר את ה-VM, להוריד את יחס ה-vCPU:pCPU ב-host, או להקטין שכנים רועשים.") },
    { q: t("vSphere HA is enabled and an ESXi host loses power. What happens to its VMs?", "vSphere HA מופעל ו-host של ESXi מאבד חשמל. מה קורה ל-VMs שלו?"),
      options: [
        t("They keep running with zero downtime via vMotion", "הן ממשיכות לרוץ בלי downtime בכלל בעזרת vMotion"),
        t("They are restarted on surviving hosts, with a few minutes of downtime", "הן מופעלות מחדש על hosts ששרדו, עם כמה דקות downtime"),
        t("DRS restores them from the last snapshot", "DRS משחזר אותן מה-snapshot האחרון"),
        t("Nothing until an admin intervenes", "כלום, עד שאדמין מתערב")
      ], answer: 1,
      explain: t("HA is a restart mechanism. vMotion needs a running source host, so it can't help after a crash. Zero-downtime protection is Fault Tolerance (lock-step secondary) or app-level redundancy.", "HA הוא מנגנון restart. vMotion צריך host מקור שרץ, אז הוא לא עוזר אחרי קריסה. הגנה בלי downtime זה Fault Tolerance (secondary שרץ ב-lock-step) או יתירות ברמת האפליקציה.") },
    { q: t("What powers AWS Lambda's per-invocation isolation?", "מה מספק את הבידוד של כל הרצה ב-AWS Lambda?"),
      options: [
        t("Docker containers sharing the host kernel", "Docker containers שחולקים את ה-kernel של ה-host"),
        t("Full ESXi VMs", "VMs מלאות של ESXi"),
        t("Firecracker microVMs on KVM", "microVMs של Firecracker מעל KVM"),
        t("KubeVirt", "KubeVirt")
      ], answer: 2,
      explain: t("Firecracker is a minimal KVM-based VMM (~125 ms boot, <5 MiB overhead) built for Lambda and Fargate: VM-grade isolation at container-like density.", "Firecracker הוא VMM מינימלי מבוסס KVM (עלייה בערך ב-125 ms, overhead של פחות מ-5 MiB) שנבנה ל-Lambda ול-Fargate: בידוד ברמת VM בצפיפות של containers.") }
  ],
  related: ["vms", "cpu", "memory", "container-runtimes-oci", "cloud-serverless", "distributed-storage-ceph"]
});

// ======================= LESSON 2: distributed-storage-ceph =======================
INFRA.lessons.push({
  id: "distributed-storage-ceph",
  track: "foundations",
  order: 62,
  icon: "🗄️",
  level: 3,
  minutes: 16,
  title: t("Enterprise & Distributed Storage: SAN, iSCSI, Ceph", "אחסון ארגוני ומבוזר: SAN, iSCSI, Ceph"),
  tldr: t(
    "Block storage reaches servers three ways — local (DAS), over a file protocol (NAS) or as raw LUNs over a network (SAN: iSCSI, Fibre Channel, NVMe-oF, always with multipath). Ceph replaces the big array with commodity servers: CRUSH computes where every object lives, OSDs replicate or erasure-code it, and RBD/CephFS/RGW expose block, file and S3. The rule that bites everyone: 3x replication means a third of raw capacity, and at 95% full on any single OSD, writes stop.",
    "Block storage מגיע לשרתים בשלוש דרכים — מקומי (DAS), דרך פרוטוקול קבצים (NAS), או כ-LUNs גולמיים ברשת (SAN: iSCSI, Fibre Channel, NVMe-oF, תמיד עם multipath). Ceph מחליף את המערך הגדול בשרתים רגילים: CRUSH מחשב איפה כל אובייקט יושב, ה-OSDs משכפלים אותו או עושים לו erasure coding, ו-RBD/CephFS/RGW חושפים block, file ו-S3. הכלל שנושך את כולם: replication של 3x אומר שליש מהקיבולת הגולמית, וכש-OSD בודד מגיע ל-95%, הכתיבות נעצרות."
  ),
  intro: {
    en: `<p>You inherit a storage cluster with 92 TB of disks. The dashboard says it's 72% full, so there seems to be plenty of room. Then one morning a team reports that its writes hang. Nothing is down, and the average still says 72%.</p>
<p>To see how that happens, we'll go step by step from a disk inside one server to a disk shared over a network, and then to <strong>Ceph</strong>, which spreads the data over many ordinary servers. On the way you'll connect to a storage array over iSCSI, read the output of <code>ceph -s</code>, and calculate how much data a cluster can honestly promise. By the end you'll know why those writes stopped, and which number to watch so that it doesn't surprise you.</p>`,
    he: `<p>אתה יורש cluster של אחסון עם 92 TB של דיסקים. ה-dashboard אומר שהוא מלא ב-72%, ולכן נראה שיש מספיק מקום. ואז בוקר אחד צוות מדווח שהכתיבות שלו תקועות. שום דבר לא נפל, והממוצע עדיין מראה 72%.</p>
<p>כדי לראות איך זה קורה, נתקדם צעד אחר צעד: מדיסק בתוך שרת אחד, לדיסק שמשותף ברשת, ומשם ל-<strong>Ceph</strong>, שמפזר את הנתונים על הרבה שרתים רגילים. בדרך תתחבר למערך אחסון ב-iSCSI, תקרא את הפלט של <code>ceph -s</code>, ותחשב כמה נתונים cluster יכול להבטיח ביושר. בסוף תדע למה הכתיבות נעצרו, ואחרי איזה מספר לעקוב כדי שזה לא יפתיע אותך.</p>`
  },
  analogy: t(
    "DAS is a bookshelf in your room. NAS is a library: you ask the librarian for a book by title (files). SAN is a warehouse that hands you an empty, numbered shelf unit over a private road (raw blocks) — what you put on it is your business. Ceph is a chain of hundreds of small warehouses run by a formula: instead of a central catalogue clerk, everyone (including the customer) can compute from the book's name exactly which three warehouses hold copies. When one warehouse burns down, the others quietly re-copy its books — and if they're already 90% full, that re-copying is what fills them to the ceiling.",
    "DAS זה מדף ספרים בחדר שלך. NAS זו ספרייה: אתה מבקש מהספרן ספר לפי שם (קבצים). SAN זה מחסן שנותן לך יחידת מדפים ריקה וממוספרת דרך כביש פרטי (blocks גולמיים) — מה ששמים עליה זה עניין שלך. Ceph זו רשת של מאות מחסנים קטנים שמנוהלת לפי נוסחה: במקום פקיד קטלוג מרכזי, כל אחד (כולל הלקוח) יכול לחשב משם הספר בדיוק באילו שלושה מחסנים יש עותקים. כשמחסן אחד נשרף, האחרים מעתיקים מחדש את הספרים שלו בשקט — ואם הם כבר מלאים ב-90%, ההעתקה הזאת היא מה שממלא אותם עד התקרה."
  ),
  sections: [
    {
      h: t("Three ways to give a server a disk", "שלוש דרכים לתת לשרת דיסק"),
      body: t(
        `<p>A server can get storage from a disk inside it (<strong>DAS</strong>), from a file server (<strong>NAS</strong>), or from a storage network (<strong>SAN</strong>). The names sound like types of boxes. What really separates them is the first row of the table, what the server sees:</p>
<table><tr><th></th><th>DAS (Direct-Attached)</th><th>NAS (Network-Attached)</th><th>SAN (Storage Area Network)</th></tr>
<tr><td>What the server sees</td><td>A local disk (SATA/SAS/NVMe)</td><td>A shared <strong>filesystem</strong> (NFS, SMB)</td><td>A raw <strong>block device</strong> (LUN) it formats itself</td></tr>
<tr><td>Protocol</td><td>SATA, SAS, PCIe/NVMe</td><td>NFS (TCP 2049), SMB (TCP 445)</td><td>iSCSI (TCP 3260), Fibre Channel, NVMe-oF (NVMe/TCP 4420, RoCE, FC)</td></tr>
<tr><td>Sharing</td><td>One host</td><td>Many clients, same files</td><td>Usually one host per LUN (or a cluster FS: VMFS, CSV, GFS2)</td></tr>
<tr><td>Latency</td><td>~10-100 µs (NVMe)</td><td>~0.3-2 ms</td><td>~0.1-1 ms (FC/NVMe-oF lowest)</td></tr>
<tr><td>Typical use</td><td>Databases on local NVMe, Kafka, Ceph OSDs themselves</td><td>Home dirs, shared assets, CI caches</td><td>VMware datastores, Oracle/SQL Server, clustered apps</td></tr>
<tr><td>Cloud equivalent</td><td>Instance store / local SSD</td><td>EFS, Azure Files, Filestore, FSx</td><td>EBS, Azure Managed Disks, Persistent Disk</td></tr></table>
<p>With a NAS the server receives files, and somebody else owns the filesystem. With a SAN it receives an empty disk, formats it, and owns everything on it. That's why many clients can share a NAS folder safely, while a LUN normally belongs to one host. If two hosts mount the same ext4 LUN, they corrupt it.</p>
<blockquote>💡 Real world: "SAN vs NAS" is about the abstraction, not the box. One NetApp controller can serve NFS shares and iSCSI LUNs. EBS is a SAN-like block service that AWS built on its own distributed storage, and the Nitro card presents it to the instance as NVMe.</blockquote>
<p>File sharing has a lesson of its own (<a href="#/lesson/filesystems-compared">NFS, SMB and other filesystems</a>), and so does RAID <a href="#/lesson/raid-levels-deep">inside a single array</a>. Here we care about storage that lives <em>across the network</em> and <em>across servers</em>. The first step is to connect a server to a disk that isn't in it.</p>`,
        `<p>שרת יכול לקבל אחסון מדיסק שבתוכו (<strong>DAS</strong>), משרת קבצים (<strong>NAS</strong>), או מרשת אחסון (<strong>SAN</strong>). השמות נשמעים כמו סוגים של קופסאות. מה שבאמת מבדיל ביניהם הוא השורה הראשונה בטבלה, מה השרת רואה:</p>
<table><tr><th></th><th>DAS (Direct-Attached)</th><th>NAS (Network-Attached)</th><th>SAN (Storage Area Network)</th></tr>
<tr><td>מה השרת רואה</td><td>דיסק מקומי (SATA/SAS/NVMe)</td><td><strong>Filesystem</strong> משותף (NFS, SMB)</td><td><strong>Block device</strong> גולמי (LUN) שהוא מפרמט בעצמו</td></tr>
<tr><td>פרוטוקול</td><td>SATA, SAS, PCIe/NVMe</td><td>NFS (TCP 2049), SMB (TCP 445)</td><td>iSCSI (TCP 3260), Fibre Channel, NVMe-oF (NVMe/TCP 4420, RoCE, FC)</td></tr>
<tr><td>שיתוף</td><td>host אחד</td><td>הרבה clients, אותם קבצים</td><td>בדרך כלל host אחד לכל LUN (או cluster FS: VMFS, CSV, GFS2)</td></tr>
<tr><td>Latency</td><td>בערך 10-100 µs (NVMe)</td><td>בערך 0.3-2 ms</td><td>בערך 0.1-1 ms (FC/NVMe-oF הכי נמוך)</td></tr>
<tr><td>שימוש טיפוסי</td><td>מסדי נתונים על NVMe מקומי, Kafka, ה-OSDs של Ceph עצמם</td><td>תיקיות בית, assets משותפים, caches של CI</td><td>datastores של VMware, Oracle/SQL Server, אפליקציות ב-cluster</td></tr>
<tr><td>המקבילה בענן</td><td>Instance store / local SSD</td><td>EFS, Azure Files, Filestore, FSx</td><td>EBS, Azure Managed Disks, Persistent Disk</td></tr></table>
<p>ב-NAS השרת מקבל קבצים, ומישהו אחר הוא הבעלים של ה-filesystem. ב-SAN הוא מקבל דיסק ריק, מפרמט אותו, והוא הבעלים של כל מה שעליו. לכן הרבה clients יכולים לחלוק תיקייה ב-NAS בבטחה, ואילו LUN שייך בדרך כלל ל-host אחד. אם שני hosts יעשו mount לאותו LUN עם ext4, הם ישחיתו אותו.</p>
<blockquote>💡 מהשטח: "SAN מול NAS" זה עניין של אבסטרקציה, לא של קופסה. controller אחד של NetApp יכול להגיש גם shares של NFS וגם LUNs של iSCSI. EBS הוא שירות block בסגנון SAN ש-AWS בנתה על אחסון מבוזר משלה, וכרטיס ה-Nitro מציג אותו ל-instance בתור NVMe.</blockquote>
<p>לשיתוף קבצים יש שיעור משלו (<a href="#/lesson/filesystems-compared">NFS, SMB ומערכות קבצים אחרות</a>), וגם ל-RAID <a href="#/lesson/raid-levels-deep">בתוך מערך בודד</a>. כאן אנחנו עוסקים באחסון שחי <em>על פני הרשת</em> ו<em>על פני שרתים</em>. הצעד הראשון הוא לחבר שרת לדיסק שלא נמצא בתוכו.</p>`
      )
    },
    {
      h: t("A disk at the other end of a cable", "דיסק בקצה השני של הכבל"),
      body: t(
        `<p><strong>iSCSI</strong> is the most accessible way to do it, because it carries ordinary SCSI disk commands over TCP. It needs a few words first. The <strong>target</strong> is the storage side: an array, TrueNAS, or Linux LIO with <code>targetcli</code>. The <strong>initiator</strong> is the client: <code>open-iscsi</code>, the Windows iSCSI Initiator, or the ESXi software adapter. A <strong>LUN</strong> is a numbered block device that the target exports.</p>
<p>Everyone is identified by an <strong>IQN</strong>, a name like <code>iqn.2005-10.org.freenas.ctl:db-lun</code>. The target decides who may connect by a list of allowed initiator IQNs, plus CHAP authentication.</p>
<p>In this session a client discovers an array, logs in and checks its disks. The array has two addresses, so follow what that does to the number of disks:</p>
${PRE_ISCSI}
<p>There's one LUN of 500 GB, and Linux shows it twice, as <code>sdb</code> and <code>sdc</code>, one for each network path. The second path isn't waste. In a SAN every host gets at least two paths (two NICs or HBAs → two switches → two array controllers), so that no single failure disconnects the disk.</p>
<p>The layer that turns the paths into one disk is <strong>multipath</strong>. In Linux, <code>dm-multipath</code> merges the duplicate <code>/dev/sdX</code> devices into one <code>/dev/mapper/mpathX</code> and switches paths when one dies. With ALUA, a way for the array to report which controller is better for each LUN, it prefers the "optimized" one. That's the <code>prio=50</code> path in the output.</p>
<p>For iSCSI, give each path its own storage VLAN or subnet, use jumbo frames (MTU 9000) end to end, and never route the traffic through a firewall.</p>
<blockquote>⚠️ Production tip: format and mount the multipath device, never the <code>/dev/sdb</code> under it. If you mount a single path, a switch reboot becomes an IO error and a read-only filesystem. Also choose <code>no_path_retry</code> and <code>queue_if_no_path</code> deliberately: queueing forever hides an outage as a hung application, and failing fast exposes it.</blockquote>
<p>Large enterprises often use <strong>Fibre Channel</strong> instead of TCP. It's a dedicated lossless network (16/32/64 Gb) with its own switches (a "fabric"), HBA cards in the servers, and addresses called WWPNs. You build two independent fabrics, A and B.</p>
<p>Access is controlled in two places. <strong>Zoning</strong> on the switches says which WWPNs may talk, and the best practice is one server HBA with its target ports per zone. <strong>LUN masking</strong> on the array says which hosts see which LUNs. Newer builds increasingly choose <strong>NVMe/TCP</strong> over plain Ethernet: NVMe semantics, no FC switches, and latency close to local NVMe.</p>
<p>In all these designs there's one big, expensive array at the center, and you grow by buying a bigger one. What if the storage were simply many ordinary servers?</p>`,
        `<p><strong>iSCSI</strong> היא הדרך הנגישה ביותר לעשות את זה, כי היא מעבירה פקודות דיסק רגילות של SCSI מעל TCP. קודם צריך כמה מילים. ה-<strong>target</strong> הוא צד האחסון: מערך, TrueNAS, או LIO של Linux עם <code>targetcli</code>. ה-<strong>initiator</strong> הוא ה-client: <code>open-iscsi</code>, ה-iSCSI Initiator של Windows, או ה-software adapter של ESXi. <strong>LUN</strong> הוא block device ממוספר שה-target מייצא.</p>
<p>כל אחד מזוהה לפי <strong>IQN</strong>, שם כמו <code>iqn.2005-10.org.freenas.ctl:db-lun</code>. ה-target מחליט מי רשאי להתחבר לפי רשימה של IQNs מורשים, ועוד אימות CHAP.</p>
<p>ב-session הזה client מגלה מערך, עושה login ובודק את הדיסקים שלו. למערך יש שתי כתובות, ולכן עקוב אחרי מה שזה עושה למספר הדיסקים:</p>
${PRE_ISCSI}
<p>יש LUN אחד של 500 GB, ו-Linux מציג אותו פעמיים, בתור <code>sdb</code> ובתור <code>sdc</code>, אחד לכל מסלול ברשת. המסלול השני הוא לא בזבוז. ב-SAN כל host מקבל לפחות שני מסלולים (שני NICs או HBAs ← שני switches ← שני controllers במערך), כדי ששום תקלה בודדת לא תנתק את הדיסק.</p>
<p>השכבה שהופכת את המסלולים לדיסק אחד היא <strong>multipath</strong>. ב-Linux, <code>dm-multipath</code> מאחד את התקני <code>/dev/sdX</code> הכפולים ל-<code>/dev/mapper/mpathX</code> אחד, ומחליף מסלול כשאחד מת. עם ALUA, דרך של המערך לדווח איזה controller עדיף לכל LUN, הוא מעדיף את המסלול ה"אופטימלי". זה המסלול עם <code>prio=50</code> בפלט.</p>
<p>ב-iSCSI תן לכל מסלול VLAN או subnet נפרד לאחסון, השתמש ב-jumbo frames (MTU 9000) מקצה לקצה, ולעולם אל תעביר את התעבורה דרך firewall.</p>
<blockquote>⚠️ טיפ לפרודקשן: פרמט את התקן ה-multipath ועשה mount אליו, אף פעם לא אל <code>/dev/sdb</code> שמתחתיו. אם עשית mount למסלול בודד, reboot של switch הופך לשגיאת IO ול-filesystem במצב read-only. בחר גם את <code>no_path_retry</code> ואת <code>queue_if_no_path</code> בכוונה: תור אינסופי מסתיר תקלה בתור אפליקציה תקועה, וכישלון מהיר חושף אותה.</blockquote>
<p>ארגונים גדולים משתמשים לעיתים קרובות ב-<strong>Fibre Channel</strong> במקום TCP. זאת רשת ייעודית בלי איבוד מידע (16, 32 או 64 Gb) עם switches משלה (ה-"fabric"), כרטיסי HBA בשרתים, וכתובות שנקראות WWPNs. בונים שני fabrics עצמאיים, A ו-B.</p>
<p>הגישה נשלטת בשני מקומות. <strong>Zoning</strong> על ה-switches קובע אילו WWPNs רשאים לדבר, וה-best practice הוא HBA אחד של שרת עם ה-ports של ה-target שלו בכל zone. <strong>LUN masking</strong> על המערך קובע אילו hosts רואים אילו LUNs. בהקמות חדשות בוחרים יותר ויותר ב-<strong>NVMe/TCP</strong> מעל Ethernet רגיל: סמנטיקה של NVMe, בלי switches של FC, ו-latency קרוב ל-NVMe מקומי.</p>
<p>בכל התכנונים האלה יש במרכז מערך אחד גדול ויקר, וכדי לגדול קונים גדול ממנו. ומה אם האחסון היה פשוט הרבה שרתים רגילים?</p>`
      )
    },
    {
      h: t("Ceph: many servers, no catalogue", "Ceph: הרבה שרתים, בלי קטלוג"),
      body: t(
        `<p>That's the idea of <strong>Ceph</strong>. Its core, <strong>RADOS</strong>, is a cluster that stores objects and heals itself, and everything else is a client of it. The work is divided between a few kinds of daemons. The two to remember are the MON, which knows the state of the cluster, and the OSD, which holds the data:</p>
<table><tr><th>Daemon</th><th>Role</th><th>How many</th></tr>
<tr><td><strong>MON</strong></td><td>Holds the cluster maps (MON, OSD, PG, CRUSH, MDS) and agrees on them via Paxos. Needs a majority quorum</td><td>3 (small) or 5 (large); odd</td></tr>
<tr><td><strong>MGR</strong></td><td>Metrics, dashboard, Prometheus exporter, orchestrator (cephadm), balancer and PG autoscaler modules</td><td>2 (active + standby)</td></tr>
<tr><td><strong>OSD</strong></td><td>One per disk (BlueStore writes straight to the raw device). Stores data, replicates to peers, heartbeats, recovers, scrubs</td><td>Tens to thousands</td></tr>
<tr><td>MDS</td><td>Metadata server for CephFS only</td><td>1+ active, standbys</td></tr>
<tr><td>RGW</td><td>S3/Swift HTTP gateway</td><td>2+ behind a load balancer</td></tr></table>
<p>The interesting question is how anyone finds an object among thousands of disks. A central lookup table would be the obvious solution, and also a bottleneck. In Ceph the location is <em>calculated</em>:</p>
<ol>
<li>An object, for example a 4 MiB chunk of a virtual disk, belongs to a <strong>pool</strong>.</li>
<li>The pool is split into <strong>placement groups</strong> (PGs), and a hash picks one: <code>pg = hash(object_name) mod pg_num</code>.</li>
<li><strong>CRUSH</strong>, a deterministic pseudo-random algorithm, turns the PG into an ordered list of OSDs. It uses a map of the hardware (root → datacenter → rack → host → osd) with weights (roughly TiB) and rules such as "3 copies, each on a different <em>host</em>". The level in that rule is the <strong>failure domain</strong>.</li>
<li>The client does this calculation itself and talks directly to the primary OSD. That's why Ceph grows without a metadata bottleneck.</li>
</ol>
<p>Why the step through PGs? They are the unit of placement and recovery, because tracking every object separately would be too much. The autoscaler aims at ~100 PGs per OSD (<code>mon_target_pg_per_osd</code>). Too few and the disks fill unevenly, too many and you pay in memory and peering.</p>
<p>The pool also decides how data is protected. You can keep full copies, or use <strong>erasure coding</strong> (EC), which splits an object into k data chunks plus m parity chunks. Compare the overhead with the number of failure domains you need:</p>
<table><tr><th>Pool type</th><th>Example</th><th>Raw overhead</th><th>Survives</th><th>Min failure domains</th><th>Best for</th></tr>
<tr><td>Replicated</td><td><code>size=3, min_size=2</code></td><td>3.0x (33% usable)</td><td>2 lost copies (IO continues with 1 lost)</td><td>3</td><td>RBD for VMs/DBs, CephFS metadata, small objects</td></tr>
<tr><td>Erasure coded</td><td><code>k=4, m=2</code></td><td>1.5x (67% usable)</td><td>Any 2 of 6 chunks</td><td>6 (7+ to heal)</td><td>RGW/S3 bulk data, backups, archives</td></tr>
<tr><td>Erasure coded</td><td><code>k=8, m=3</code></td><td>1.375x (73%)</td><td>Any 3 of 11</td><td>11 (12+)</td><td>Large object stores</td></tr></table>
<p>Erasure coding saves a lot of raw space. It costs more CPU, and small writes are slower, because changing a little data means reading and rewriting chunks across k+m OSDs. So the usual design is replicated pools for block storage and EC for objects.</p>
<p>Notice <code>min_size=2</code> in the first row. A PG that drops to one copy <strong>stops serving IO</strong> (it becomes inactive) and doesn't risk the only copy left. Never set <code>min_size=1</code> in production to "keep things running".</p>
<p>Applications don't speak RADOS directly. They use one of three interfaces: <strong>RBD</strong> gives block devices for VMs and Kubernetes (thin, with snapshots and mirroring), <strong>CephFS</strong> gives a POSIX filesystem and needs an MDS, and <strong>RGW</strong> gives S3 and Swift object storage with multisite replication.</p>
<p>That's the theory. What does it look like on the day a disk dies?</p>`,
        `<p>זה הרעיון של <strong>Ceph</strong>. הליבה שלו, <strong>RADOS</strong>, היא cluster שמאחסן אובייקטים ומרפא את עצמו, וכל השאר הם clients שלה. העבודה מחולקת בין כמה סוגי daemons. שניים שכדאי לזכור הם ה-MON, שיודע מה מצב ה-cluster, וה-OSD, שמחזיק את הנתונים:</p>
<table><tr><th>Daemon</th><th>תפקיד</th><th>כמה</th></tr>
<tr><td><strong>MON</strong></td><td>מחזיק את מפות ה-cluster (MON, OSD, PG, CRUSH, MDS) ומגיע עליהן להסכמה דרך Paxos. צריך quorum של רוב</td><td>3 (קטן) או 5 (גדול); מספר אי-זוגי</td></tr>
<tr><td><strong>MGR</strong></td><td>מטריקות, dashboard, Prometheus exporter, orchestrator (cephadm), ומודולים של balancer ו-PG autoscaler</td><td>2 (active + standby)</td></tr>
<tr><td><strong>OSD</strong></td><td>אחד לכל דיסק (BlueStore כותב ישירות להתקן הגולמי). מאחסן נתונים, משכפל ל-peers, שולח heartbeats, מתאושש ועושה scrub</td><td>עשרות עד אלפים</td></tr>
<tr><td>MDS</td><td>שרת metadata רק בשביל CephFS</td><td>1+ פעילים, ועוד standbys</td></tr>
<tr><td>RGW</td><td>Gateway של HTTP ל-S3/Swift</td><td>2+ מאחורי load balancer</td></tr></table>
<p>השאלה המעניינת היא איך מוצאים אובייקט בין אלפי דיסקים. טבלת חיפוש מרכזית הייתה הפתרון המובן מאליו, וגם צוואר בקבוק. ב-Ceph את המיקום <em>מחשבים</em>:</p>
<ol>
<li>אובייקט, למשל chunk של 4 MiB מתוך דיסק וירטואלי, שייך ל-<strong>pool</strong>.</li>
<li>ה-pool מחולק ל-<strong>placement groups</strong> (PGs), ו-hash בוחר אחד מהם: <code>pg = hash(object_name) mod pg_num</code>.</li>
<li><strong>CRUSH</strong>, אלגוריתם דטרמיניסטי פסאודו-אקראי, הופך את ה-PG לרשימה מסודרת של OSDs. הוא משתמש במפה של החומרה (root ← datacenter ← rack ← host ← osd) עם משקלים (בערך TiB) ועם חוקים כמו "3 עותקים, כל אחד על <em>host</em> אחר". הרמה שמופיעה בחוק הזה היא ה-<strong>failure domain</strong>.</li>
<li>ה-client עושה את החישוב בעצמו ומדבר ישירות עם ה-OSD הראשי. בגלל זה Ceph גדל בלי צוואר בקבוק של metadata.</li>
</ol>
<p>למה צריך את השלב של ה-PGs? הם יחידת המיקום וההתאוששות, כי לעקוב אחרי כל אובייקט בנפרד זה יותר מדי. ה-autoscaler מכוון לבערך 100 PGs לכל OSD (<code>mon_target_pg_per_osd</code>). אם יש מעט מדי, הדיסקים מתמלאים בצורה לא אחידה. אם יש יותר מדי, משלמים בזיכרון וב-peering.</p>
<p>ה-pool קובע גם איך הנתונים מוגנים. אפשר לשמור עותקים מלאים, ואפשר להשתמש ב-<strong>erasure coding</strong> (EC), שמחלק אובייקט ל-k חלקים של נתונים ועוד m חלקי parity. השווה את ה-overhead למספר ה-failure domains שצריך:</p>
<table><tr><th>סוג pool</th><th>דוגמה</th><th>Overhead גולמי</th><th>שורד</th><th>מינימום failure domains</th><th>הכי מתאים ל</th></tr>
<tr><td>Replicated</td><td><code>size=3, min_size=2</code></td><td>3.0x (33% שמיש)</td><td>אובדן 2 עותקים (IO ממשיך עם עותק 1 שאבד)</td><td>3</td><td>RBD ל-VMs ולמסדי נתונים, metadata של CephFS, אובייקטים קטנים</td></tr>
<tr><td>Erasure coded</td><td><code>k=4, m=2</code></td><td>1.5x (67% שמיש)</td><td>כל 2 מתוך 6 chunks</td><td>6 (7+ כדי להתאושש)</td><td>נתוני bulk של RGW/S3, גיבויים, ארכיון</td></tr>
<tr><td>Erasure coded</td><td><code>k=8, m=3</code></td><td>1.375x (73%)</td><td>כל 3 מתוך 11</td><td>11 (12+)</td><td>Object stores גדולים</td></tr></table>
<p>Erasure coding חוסך הרבה נפח גולמי. הוא עולה יותר CPU, וכתיבות קטנות איטיות יותר, כי שינוי של מעט נתונים דורש לקרוא ולכתוב מחדש חלקים על פני k+m OSDs. לכן התכנון המקובל הוא pools של replication ל-block, ו-EC לאובייקטים.</p>
<p>שים לב ל-<code>min_size=2</code> בשורה הראשונה. PG שיורד לעותק אחד <strong>מפסיק לשרת IO</strong> (הוא הופך ל-inactive) ולא מסכן את העותק היחיד שנשאר. לעולם אל תגדיר <code>min_size=1</code> בפרודקשן "כדי שהכול ימשיך לעבוד".</p>
<p>אפליקציות לא מדברות ישירות עם RADOS. הן משתמשות באחד משלושה ממשקים: <strong>RBD</strong> נותן block devices ל-VMs ול-Kubernetes (thin, עם snapshots ו-mirroring), <strong>CephFS</strong> נותן filesystem של POSIX וצריך MDS, ו-<strong>RGW</strong> נותן object storage של S3 ושל Swift עם multisite replication.</p>
<p>זאת התאוריה. איך זה נראה ביום שבו דיסק מת?</p>`
      )
    },
    {
      h: t("The morning a disk dies", "הבוקר שבו דיסק מת"),
      body: t(
        `<p>The first command is always <code>ceph -s</code>. Before you read my explanation, try to answer three questions from this output: what's broken, can clients still work, and is the cluster already copying data?</p>
${PRE_CEPH_S}
<p>Read it from the top. The health is a warning, and all 3 MONs are in the quorum. The line <code>23 up, 24 in</code> says that one OSD process is dead but still counts for placement. 41 PGs have fewer copies than they should, yet they're <code>active</code>, and the client IO line shows traffic. So one disk is out, clients are fine, and no recovery has started: the OSD went down only 4 minutes ago.</p>
<p>Ceph is waiting on purpose. An OSD that is <strong>down</strong> is marked <strong>out</strong> only after <code>mon_osd_down_out_interval</code>, 600 seconds by default. Then CRUSH maps its PGs to other OSDs, and <strong>backfill and recovery</strong> re-create the missing copies there. Before planned maintenance run <code>ceph osd set noout</code>, so that a simple reboot doesn't start this copying.</p>
<p>The health line can say many other things. This table maps the common codes to a first move. The three that contain FULL matter most for our story:</p>
<table><tr><th>Health code</th><th>Meaning</th><th>First move</th></tr>
<tr><td><code>OSD_DOWN</code></td><td>OSD daemon not heartbeating</td><td><code>ceph osd tree down</code>, check disk/host/<code>journalctl -u ceph-osd@N</code></td></tr>
<tr><td><code>PG_DEGRADED</code></td><td>Some objects have fewer copies than <code>size</code></td><td>Normal during recovery; watch it shrink</td></tr>
<tr><td><code>PG_AVAILABILITY</code> (inactive/down PGs)</td><td>PGs can't serve IO — clients hang</td><td>Urgent: <code>ceph health detail</code>, <code>ceph pg dump_stuck inactive</code>, bring OSDs back</td></tr>
<tr><td><code>OSD_NEARFULL</code></td><td>An OSD passed 85%</td><td>Plan capacity now, rebalance</td></tr>
<tr><td><code>OSD_BACKFILLFULL</code></td><td>An OSD passed 90%: it refuses incoming backfill</td><td>Recovery stalls (<code>backfill_toofull</code>); rebalance or add OSDs</td></tr>
<tr><td><code>OSD_FULL</code> (HEALTH_ERR)</td><td>An OSD passed 95%: the cluster blocks writes to affected pools</td><td>Emergency: add capacity / delete data; temporarily nudge the ratio</td></tr>
<tr><td><code>SLOW_OPS</code></td><td>Requests blocked &gt;30 s</td><td>Find the slow OSD/disk/network; often a dying disk</td></tr>
<tr><td><code>MON_CLOCK_SKEW</code></td><td>MON clocks differ &gt;0.05 s</td><td>Fix chrony/NTP</td></tr>
<tr><td><code>OSDMAP_FLAGS</code></td><td>noout/norebalance etc. still set</td><td>Unset after maintenance</td></tr></table>
<p><strong>Capacity is measured per OSD, not per cluster.</strong> The limits are <strong>nearfull 0.85</strong>, <strong>backfillfull 0.90</strong> and <strong>full 0.95</strong> (see them with <code>ceph osd dump | grep ratio</code>). A single OSD at 95% blocks writes to the pools it serves, even when the cluster's average is 70%. That is our opening: 72% on average, and one unlucky disk at 95%. Look for it with <code>ceph osd df</code>, in the %USE and VAR columns, and keep the <code>balancer</code> module on in <code>upmap</code> mode.</p>
<p>A dying disk makes this worse, because its data must land on the others. <strong>Recovery has a price</strong> in performance too, since backfill competes with client IO. Since the Quincy release the OSDs use the <strong>mClock</strong> scheduler. Set <code>ceph config set osd osd_mclock_profile high_client_ops</code> to protect latency, or <code>high_recovery_ops</code> to heal faster at night. On older releases you tune <code>osd_max_backfills</code> and <code>osd_recovery_max_active</code>.</p>
<p>Now we can calculate what the inherited cluster can promise. It has 4 hosts × 6 × 3.84 TB NVMe:</p>
<ul>
<li>Raw capacity is 92 TB, about 83.8 TiB.</li>
<li>With size=3, a third of it is usable: about 27.9 TiB.</li>
<li>Each OSD should stay under 85% even <em>after</em> you lose the largest failure domain. With N equal hosts the safe fill is about 0.85 × (N−1)/N = 0.85 × 3/4 ≈ 64%, which leaves about <strong>17.8 TiB</strong>.</li>
</ul>
<p>So "92 TB of disks" honestly means about 18 TiB of data. At 72% full, this cluster was already past its safe point.</p>
<blockquote>⚠️ Production tip: alert at 70-75% raw usage, not at nearfull. Ordering hardware, racking it and backfilling onto it takes weeks, and a cluster can go from 80% to 95% in an afternoon, when an OSD dies and its data has to land somewhere.</blockquote>
<p>All this is real operational work. Do you need Ceph at all, and does Kubernetes make it easier?</p>`,
        `<p>הפקודה הראשונה היא תמיד <code>ceph -s</code>. לפני שתקרא את ההסבר שלי, נסה לענות מתוך הפלט הזה על שלוש שאלות: מה התקלקל, האם ה-clients עדיין יכולים לעבוד, והאם ה-cluster כבר מעתיק נתונים?</p>
${PRE_CEPH_S}
<p>קרא מלמעלה. ה-health הוא אזהרה, וכל 3 ה-MONs נמצאים ב-quorum. השורה <code>23 up, 24 in</code> אומרת שתהליך OSD אחד מת, אבל הוא עדיין נספר לצורך מיקום. ל-41 PGs יש פחות עותקים ממה שצריך, ובכל זאת הם <code>active</code>, ושורת ה-IO של ה-clients מראה תעבורה. כלומר דיסק אחד יצא, ה-clients בסדר, ושום התאוששות עוד לא התחילה: ה-OSD נפל רק לפני 4 דקות.</p>
<p>Ceph מחכה בכוונה. OSD שהוא <strong>down</strong> מסומן בתור <strong>out</strong> רק אחרי <code>mon_osd_down_out_interval</code>, כברירת מחדל 600 שניות. אז CRUSH ממפה את ה-PGs שלו ל-OSDs אחרים, ותהליכי <strong>backfill ו-recovery</strong> יוצרים שם מחדש את העותקים החסרים. לפני תחזוקה מתוכננת הרץ <code>ceph osd set noout</code>, כדי ש-reboot פשוט לא יתחיל את ההעתקה הזאת.</p>
<p>שורת ה-health יכולה לומר עוד הרבה דברים. הטבלה הזאת מתאימה לכל קוד נפוץ צעד ראשון. שלושת הקודים שיש בהם FULL הם החשובים ביותר לסיפור שלנו:</p>
<table><tr><th>קוד health</th><th>משמעות</th><th>צעד ראשון</th></tr>
<tr><td><code>OSD_DOWN</code></td><td>ה-daemon של ה-OSD לא שולח heartbeats</td><td><code>ceph osd tree down</code>, לבדוק דיסק, host ו-<code>journalctl -u ceph-osd@N</code></td></tr>
<tr><td><code>PG_DEGRADED</code></td><td>לחלק מהאובייקטים יש פחות עותקים מ-<code>size</code></td><td>נורמלי בזמן התאוששות; לראות שזה קטן</td></tr>
<tr><td><code>PG_AVAILABILITY</code> (PGs במצב inactive/down)</td><td>PGs לא יכולים לשרת IO — ה-clients נתקעים</td><td>דחוף: <code>ceph health detail</code>, <code>ceph pg dump_stuck inactive</code>, להחזיר OSDs</td></tr>
<tr><td><code>OSD_NEARFULL</code></td><td>OSD עבר 85%</td><td>לתכנן קיבולת עכשיו, לאזן</td></tr>
<tr><td><code>OSD_BACKFILLFULL</code></td><td>OSD עבר 90%: הוא מסרב לקבל backfill</td><td>ההתאוששות נתקעת (<code>backfill_toofull</code>); לאזן או להוסיף OSDs</td></tr>
<tr><td><code>OSD_FULL</code> (HEALTH_ERR)</td><td>OSD עבר 95%: ה-cluster חוסם כתיבות ל-pools המושפעים</td><td>חירום: להוסיף קיבולת או למחוק נתונים; להזיז זמנית את ה-ratio</td></tr>
<tr><td><code>SLOW_OPS</code></td><td>בקשות תקועות יותר מ-30 שניות</td><td>למצוא את ה-OSD, הדיסק או הרשת האיטיים; הרבה פעמים דיסק גוסס</td></tr>
<tr><td><code>MON_CLOCK_SKEW</code></td><td>השעונים של ה-MONs שונים ביותר מ-0.05 שניות</td><td>לתקן chrony/NTP</td></tr>
<tr><td><code>OSDMAP_FLAGS</code></td><td>noout/norebalance וכו' עדיין מוגדרים</td><td>לבטל אחרי התחזוקה</td></tr></table>
<p><strong>הקיבולת נמדדת לכל OSD, לא לכל ה-cluster.</strong> הספים הם <strong>nearfull 0.85</strong>, אחריו <strong>backfillfull 0.90</strong> ולבסוף <strong>full 0.95</strong> (רואים אותם עם <code>ceph osd dump | grep ratio</code>). OSD בודד ב-95% חוסם כתיבות ל-pools שהוא משרת, גם כשהממוצע של ה-cluster הוא 70%. זאת הפתיחה שלנו: 72% בממוצע, ודיסק אחד חסר מזל ב-95%. חפש אותו עם <code>ceph osd df</code>, בעמודות %USE ו-VAR, והשאר את מודול ה-<code>balancer</code> פעיל במצב <code>upmap</code>.</p>
<p>דיסק שמת מחמיר את זה, כי הנתונים שלו חייבים לנחות על האחרים. <strong>להתאוששות יש מחיר</strong> גם בביצועים, כי ה-backfill מתחרה ב-IO של ה-clients. מאז גרסת Quincy ה-OSDs משתמשים ב-scheduler בשם <strong>mClock</strong>. הגדר <code>ceph config set osd osd_mclock_profile high_client_ops</code> כדי להגן על ה-latency, או <code>high_recovery_ops</code> כדי להתאושש מהר יותר בלילה. בגרסאות ישנות יותר מכווננים את <code>osd_max_backfills</code> ואת <code>osd_recovery_max_active</code>.</p>
<p>עכשיו אפשר לחשב מה ה-cluster שירשת יכול להבטיח. יש בו 4 hosts, ובכל אחד 6 דיסקי NVMe של 3.84 TB:</p>
<ul>
<li>הקיבולת הגולמית היא 92 TB, בערך 83.8 TiB.</li>
<li>עם size=3 רק שליש ממנה שמיש: בערך 27.9 TiB.</li>
<li>כל OSD צריך להישאר מתחת ל-85% גם <em>אחרי</em> אובדן ה-failure domain הגדול ביותר. עם N hosts זהים, המילוי הבטוח הוא בערך <code>0.85 × (N−1)/N</code>, וכאן <code>0.85 × 3/4</code>, כלומר כ-64%. נשארים בערך <strong>17.8 TiB</strong>.</li>
</ul>
<p>כלומר "92 TB של דיסקים" הם ביושר בערך 18 TiB של נתונים. במילוי של 72%, ה-cluster הזה כבר עבר את הנקודה הבטוחה שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר התראה ב-70-75% שימוש גולמי, ולא ב-nearfull. הזמנת חומרה, התקנה ב-rack ו-backfill אליה לוקחים שבועות, ו-cluster יכול לעבור מ-80% ל-95% באחר צהריים אחד, כש-OSD מת והנתונים שלו חייבים לנחות איפשהו.</blockquote>
<p>כל זה הוא עבודת תפעול אמיתית. האם אתה צריך Ceph בכלל, והאם Kubernetes מקל על זה?</p>`
      )
    },
    {
      h: t("Ceph in Kubernetes, and when to pick something else", "Ceph בתוך Kubernetes, ומתי לבחור משהו אחר"),
      body: t(
        `<p><strong>Rook</strong> (a graduated CNCF project) is an operator that runs Ceph inside Kubernetes. You declare a <code>CephCluster</code>, pools and StorageClasses. Rook starts the MON, MGR and OSD Pods on the raw disks of the nodes and connects the Ceph CSI driver, so a PVC becomes an RBD image (RWO) or a CephFS subvolume (RWX). If the path from a PVC to a StorageClass is new to you, read <a href="#/lesson/k8s-storage">Kubernetes storage</a> first.</p>
<p>In this manifest look for two things: which disks Ceph will take, and what a developer will have to know.</p>
${PRE_ROOK}
<p>Ceph takes only the two disks we named on <code>storage-1</code>; in a real cluster you list at least three nodes. The developer needs to know one name, <code>ceph-block</code>. Two parts are left out to keep the sample short: the <code>CephBlockPool</code> named <code>replicapool</code>, and the <code>csi.storage.k8s.io/...-secret-name</code> parameters that let the CSI driver log in to Ceph. Copy both from the <code>storageclass.yaml</code> example in the Rook repository.</p>
<p>Rook automates the installation, and you still operate a Ceph cluster. So compare the alternatives before you commit, and read the last column first:</p>
<table><tr><th>Option</th><th>What it is</th><th>Good fit</th><th>Watch out</th></tr>
<tr><td><strong>Ceph (cephadm / Rook)</strong></td><td>Unified block + file + object, scales to PBs</td><td>Private cloud, OpenStack, Proxmox clusters, big k8s platforms</td><td>Operationally heavy; wants ≥3-5 nodes, fast network (25 Gb+), real expertise</td></tr>
<tr><td><strong>Longhorn</strong> (SUSE/Rancher, CNCF)</td><td>k8s-native block storage: each volume has its own engine + replicas (default 3) on node disks</td><td>Small/medium clusters, edge, simple RWO volumes, built-in backups to S3/NFS</td><td>Lower performance than Ceph on NVMe at scale; RWX via an NFS share-manager</td></tr>
<tr><td><strong>MinIO</strong></td><td>S3-compatible object storage with erasure coding</td><td>On-prem S3 for backups, data lakes</td><td>The open-source repository was archived in 2026 and is no longer maintained. The vendor points to its AIStor product; check its license, or choose another S3 server</td></tr>
<tr><td><strong>GlusterFS</strong></td><td>Distributed file system</td><td>Legacy installs</td><td>Red Hat Gluster Storage reached end of life (2024) and upstream activity is low; Kubernetes removed its in-tree driver. Don't start new projects on it</td></tr>
<tr><td><strong>NetApp ONTAP</strong></td><td>Enterprise arrays/software: NFS, SMB, iSCSI, NVMe; snapshots, SnapMirror replication</td><td>Enterprises wanting one vendor and support; also as a managed cloud service (FSx for ONTAP, Azure NetApp Files)</td><td>Cost, vendor lock-in</td></tr>
<tr><td><strong>Everpure</strong> (formerly Pure Storage)</td><td>All-flash arrays (FlashArray block, FlashBlade file/object), always-on dedupe/compression</td><td>Databases and VMware/virtualization farms that need low, predictable latency</td><td>Cost; capacity quotes are often "effective" (after data reduction)</td></tr></table>
<p>A rough rule comes out of the table. For a small Kubernetes cluster that needs simple volumes, Longhorn is less work. If you want one platform for block, file and objects, and have people to run it, that's Ceph. If you'd rather pay a vendor to answer the phone, that's what the commercial arrays are for.</p>
<blockquote>💡 Real world: a 3-node Proxmox cluster with Ceph on 1 GbE "works" in the lab and falls over in production, because every write goes to 3 OSDs over the network and recovery saturates the link. The common minimum for real use is 10 GbE (25 GbE for NVMe) with a separate cluster network, enterprise SSDs with power-loss protection, and no hardware RAID under the OSDs. Give Ceph raw disks through an HBA or IT mode.</blockquote>
<p>Back to the team whose writes hang. The average was 72%, one OSD had crossed 95%, and Ceph blocked writes to protect the data. You now know where to look (<code>ceph osd df</code>), what to fix (the balance, then the capacity), and why the alert should have fired weeks earlier. Remember the ladder: at 85 Ceph warns, at 90 it stops healing, at 95 it stops writing. And when somebody quotes you raw terabytes, ask how much is left after three copies and one dead host.</p>`,
        `<p><strong>Rook</strong> (פרויקט graduated של CNCF) הוא operator שמריץ Ceph בתוך Kubernetes. אתה מצהיר על <code>CephCluster</code>, על pools ועל StorageClasses. Rook מעלה את ה-Pods של MON, MGR ו-OSD על הדיסקים הגולמיים של ה-nodes ומחבר את ה-CSI driver של Ceph, וכך PVC הופך ל-image של RBD (RWO) או ל-subvolume של CephFS (RWX). אם הדרך מ-PVC ל-StorageClass חדשה לך, קרא קודם את השיעור על <a href="#/lesson/k8s-storage">אחסון ב-Kubernetes</a>.</p>
<p>ב-manifest הזה חפש שני דברים: אילו דיסקים Ceph ייקח, ומה מפתח יצטרך לדעת.</p>
${PRE_ROOK}
<p>Ceph לוקח רק את שני הדיסקים שציינו ב-<code>storage-1</code>. ב-cluster אמיתי רושמים לפחות שלושה nodes. המפתח צריך לדעת שם אחד, <code>ceph-block</code>. שני חלקים הושמטו כדי שהדוגמה תישאר קצרה: ה-<code>CephBlockPool</code> בשם <code>replicapool</code>, והפרמטרים <code>csi.storage.k8s.io/...-secret-name</code> שמאפשרים ל-CSI driver להזדהות מול Ceph. העתק את שניהם מהדוגמה <code>storageclass.yaml</code> שב-repository של Rook.</p>
<p>Rook הופך את ההתקנה לאוטומטית, ועדיין אתה מתפעל cluster של Ceph. לכן השווה את החלופות לפני שאתה מתחייב, וקרא קודם את העמודה האחרונה:</p>
<table><tr><th>אפשרות</th><th>מה זה</th><th>מתאים ל</th><th>לשים לב</th></tr>
<tr><td><strong>Ceph (cephadm / Rook)</strong></td><td>Block + file + object מאוחדים, גדל עד PBs</td><td>ענן פרטי, OpenStack, clusters של Proxmox, פלטפורמות k8s גדולות</td><td>כבד תפעולית; רוצה לפחות 3-5 nodes, רשת מהירה (25 Gb ומעלה), ומומחיות אמיתית</td></tr>
<tr><td><strong>Longhorn</strong> (SUSE/Rancher, CNCF)</td><td>Block storage שנבנה ל-k8s: לכל volume יש engine משלו ו-replicas (ברירת מחדל 3) על הדיסקים של ה-nodes</td><td>Clusters קטנים ובינוניים, edge, volumes פשוטים של RWO, גיבויים מובנים ל-S3/NFS</td><td>ביצועים נמוכים מ-Ceph על NVMe בסקייל; RWX דרך share-manager של NFS</td></tr>
<tr><td><strong>MinIO</strong></td><td>Object storage תואם S3 עם erasure coding</td><td>S3 ב-on-prem לגיבויים ול-data lakes</td><td>ה-repository בקוד פתוח הועבר לארכיון ב-2026 וכבר לא מתוחזק. היצרן מפנה למוצר AIStor שלו; בדוק את הרישיון, או בחר שרת S3 אחר</td></tr>
<tr><td><strong>GlusterFS</strong></td><td>File system מבוזר</td><td>התקנות legacy</td><td>Red Hat Gluster Storage הגיע ל-end of life (2024) והפעילות ב-upstream נמוכה; Kubernetes הסיר את ה-driver המובנה שלו. לא מתחילים עליו פרויקטים חדשים</td></tr>
<tr><td><strong>NetApp ONTAP</strong></td><td>מערכים ותוכנה ארגוניים: NFS, SMB, iSCSI, NVMe; snapshots, replication של SnapMirror</td><td>ארגונים שרוצים ספק אחד ותמיכה; גם כשירות מנוהל בענן (FSx for ONTAP, Azure NetApp Files)</td><td>מחיר, vendor lock-in</td></tr>
<tr><td><strong>Everpure</strong> (לשעבר Pure Storage)</td><td>מערכי all-flash (FlashArray ל-block, FlashBlade ל-file/object), עם dedupe ודחיסה תמיד פעילים</td><td>מסדי נתונים וחוות וירטואליזציה של VMware שצריכות latency נמוך וצפוי</td><td>מחיר; הצעות קיבולת הן הרבה פעמים "effective" (אחרי הקטנת נתונים)</td></tr></table>
<p>מהטבלה יוצא כלל גס. ל-cluster קטן של Kubernetes שצריך volumes פשוטים, Longhorn דורש פחות עבודה. אם אתה רוצה פלטפורמה אחת ל-block, לקבצים ולאובייקטים, ויש לך אנשים שיפעילו אותה, זה Ceph. אם אתה מעדיף לשלם ליצרן שיענה לטלפון, בשביל זה יש מערכים מסחריים.</p>
<blockquote>💡 מהשטח: cluster של Proxmox עם 3 nodes ו-Ceph על 1 GbE "עובד" במעבדה וקורס בפרודקשן, כי כל כתיבה הולכת ל-3 OSDs ברשת, וההתאוששות חונקת את ה-link. המינימום המקובל לשימוש אמיתי הוא 10 GbE (ול-NVMe עדיף 25 GbE) עם cluster network נפרד, SSDs ארגוניים עם power-loss protection, ובלי RAID בחומרה מתחת ל-OSDs. תן ל-Ceph דיסקים גולמיים, דרך HBA או ב-IT mode.</blockquote>
<p>נחזור לצוות שהכתיבות שלו תקועות. הממוצע היה 72%, OSD אחד עבר את ה-95%, ו-Ceph חסם כתיבות כדי להגן על הנתונים. עכשיו אתה יודע איפה לחפש (<code>ceph osd df</code>), מה לתקן (קודם את האיזון, אחר כך את הקיבולת), ולמה ההתראה הייתה צריכה לקפוץ שבועות קודם. זכור את הסולם: ב-85 Ceph מזהיר, ב-90 הוא מפסיק לרפא, ב-95 הוא מפסיק לכתוב. וכשמישהו מצטט לך terabytes גולמיים, שאל כמה נשאר אחרי שלושה עותקים ו-host אחד מת.</p>`
      )
    }
  ],
  diagram: "client (RBD / CephFS / RGW)\n   | object name -> hash -> PG -> CRUSH(map, rule) -> [osd.3 primary, osd.11, osd.20]\n   v  (no central lookup; client talks to the primary OSD directly)\n+-------- host A --------+ +-------- host B --------+ +-------- host C --------+\n| osd.3  osd.4  osd.5   | | osd.11 osd.12 osd.13  | | osd.20 osd.21 osd.22  |\n+-----------------------+ +-----------------------+ +-----------------------+\n MON x3 (Paxos quorum: maps)   MGR x2 (metrics, balancer)\nfull ratios per OSD: nearfull 85% -> backfillfull 90% -> full 95% = writes blocked",
  handsOn: [
    { cmd: "ceph -s && ceph health detail", what: t("Cluster status and the exact reason behind every HEALTH_WARN/ERR code.", "סטטוס ה-cluster והסיבה המדויקת מאחורי כל קוד HEALTH_WARN/ERR.") },
    { cmd: "ceph osd df tree", what: t("Per-OSD %USE and VAR grouped by host — find the one OSD that will hit full first.", "%USE ו-VAR לכל OSD, מקובצים לפי host — למצוא את ה-OSD היחיד שיגיע ראשון ל-full.") },
    { cmd: "ceph osd pool ls detail && ceph df", what: t("Pool size/min_size, EC profiles, PG counts, and STORED vs USED (raw) per pool.", "size/min_size של כל pool, פרופילי EC, מספר PGs, ו-STORED מול USED (גולמי) לכל pool.") },
    { cmd: "ceph osd set noout   # ...maintenance...   ceph osd unset noout", what: t("Reboot a storage node without triggering a full rebalance.", "לעשות reboot ל-node של אחסון בלי להפעיל rebalance מלא.") },
    { cmd: "sudo iscsiadm -m session -P 3 && sudo multipath -ll", what: t("On a SAN client: list iSCSI sessions with their disks, and confirm every LUN has two healthy paths.", "על client של SAN: לראות את ה-sessions של iSCSI עם הדיסקים שלהם, ולוודא שלכל LUN יש שני מסלולים תקינים.") }
  ],
  mnemonic: t(
    "\"Hash, PG, CRUSH, OSD\" — that's how Ceph finds data. And the full ladder: 85 warns, 90 stops healing, 95 stops writing.",
    "\"Hash, PG, CRUSH, OSD\" — ככה Ceph מוצא נתונים. וסולם המילוי: 85 מזהיר, 90 עוצר ריפוי, 95 עוצר כתיבות."
  ),
  pitfalls: [
    t("Planning capacity on raw TB: with size=3 and headroom to survive losing a host, 'usable' is often only 20-25% of raw. Quote usable-after-failure, not raw.", "לתכנן קיבולת לפי TB גולמי: עם size=3 ומרווח כדי לשרוד אובדן host, ה'שמיש' הוא הרבה פעמים רק 20-25% מהגולמי. מצטטים שמיש-אחרי-כשל, לא גולמי."),
    t("Watching only the cluster-wide %: one imbalanced OSD hitting 95% blocks writes for every pool it serves. Watch max OSD %USE and keep the upmap balancer on.", "להסתכל רק על האחוז של כל ה-cluster: OSD אחד לא מאוזן שמגיע ל-95% חוסם כתיבות לכל pool שהוא משרת. עוקבים אחרי ה-%USE המקסימלי של OSD ומשאירים את ה-upmap balancer פעיל."),
    t("Setting min_size=1 to 'keep things running' during an outage: a write acknowledged by a single OSD that then dies is lost data, and recovery from it is painful.", "להגדיר min_size=1 כדי 'שהכל ימשיך לעבוד' בזמן תקלה: כתיבה שאושרה ע\"י OSD יחיד שאחר כך מת היא נתונים שאבדו, וההתאוששות מזה כואבת."),
    t("Mounting a single iSCSI path instead of the multipath device, or running iSCSI on a shared, firewalled, 1500-MTU network — a switch reboot becomes a read-only filesystem.", "לעשות mount למסלול iSCSI בודד במקום להתקן ה-multipath, או להריץ iSCSI על רשת משותפת, עם firewall ו-MTU של 1500 — reboot של switch הופך ל-filesystem במצב read-only.")
  ],
  interview: [
    { q: t("How does a Ceph client know which OSD holds an object, and why does that matter?", "איך client של Ceph יודע איזה OSD מחזיק אובייקט, ולמה זה חשוב?"),
      a: t("It computes it: hash the object name into a PG of the pool, then run CRUSH with the current OSD map and the pool's rule to get the ordered OSD list, and send IO to the primary. There's no central metadata lookup in the data path, so there's no single bottleneck and adding OSDs scales throughput; MONs only distribute the maps.", "הוא מחשב את זה: עושה hash לשם האובייקט ל-PG בתוך ה-pool, ואז מריץ CRUSH עם ה-OSD map הנוכחי והחוק של ה-pool כדי לקבל רשימה מסודרת של OSDs, ושולח את ה-IO ל-primary. אין חיפוש metadata מרכזי בנתיב הנתונים, אז אין צוואר בקבוק יחיד, והוספת OSDs מגדילה throughput; ה-MONs רק מפיצים את המפות.") },
    { q: t("Replication or erasure coding for a 2 PB backup repository and for VM disks?", "Replication או erasure coding למאגר גיבויים של 2 PB ולדיסקים של VMs?"),
      a: t("Backups: EC (e.g. 8+3 at 1.375x vs 3x) — large sequential writes, capacity dominates, needs at least k+m (+1) failure domains. VM disks: 3x replication — small random writes, low latency, simpler recovery. Many clusters run both: an RBD replicated pool and an RGW EC data pool.", "גיבויים: EC (למשל 8+3 ב-1.375x לעומת 3x) — כתיבות סדרתיות גדולות, הקיבולת היא העיקר, וצריך לפחות k+m (+1) failure domains. דיסקים של VMs: replication של 3x — כתיבות קטנות ואקראיות, latency נמוך, התאוששות פשוטה יותר. הרבה clusters מריצים את שניהם: pool של RBD עם replication ו-pool נתונים של RGW עם EC.") },
    { q: t("What's the difference between iSCSI and NFS from the server's point of view?", "מה ההבדל בין iSCSI ל-NFS מנקודת המבט של השרת?"),
      a: t("iSCSI gives the server a raw block device; the server owns the filesystem (ext4/XFS/VMFS), so only one host should mount it unless it's a cluster filesystem. NFS gives a shared filesystem owned by the NAS; many clients can read/write the same files, with locking and permissions handled by the server. Block suits databases and hypervisor datastores; file suits shared content.", "iSCSI נותן לשרת block device גולמי; השרת הוא הבעלים של ה-filesystem (ext4/XFS/VMFS), אז רק host אחד אמור לעשות לו mount, אלא אם זה cluster filesystem. NFS נותן filesystem משותף שה-NAS הוא הבעלים שלו; הרבה clients יכולים לקרוא ולכתוב לאותם קבצים, וה-locking וההרשאות מטופלים ע\"י השרת. Block מתאים למסדי נתונים ול-datastores של hypervisors; file מתאים לתוכן משותף.") }
  ],
  quiz: [
    { q: t("A Ceph cluster averages 72% used, but writes to one pool are blocked. Most likely cause?", "Cluster של Ceph נמצא בממוצע על 72% שימוש, אבל כתיבות ל-pool אחד חסומות. מה הסיבה הסבירה?"),
      options: [
        t("The MONs lost quorum", "ה-MONs איבדו quorum"),
        t("One OSD serving that pool crossed the 95% full ratio", "OSD אחד שמשרת את ה-pool עבר את ה-full ratio של 95%"),
        t("The pool has too many PGs", "יש ל-pool יותר מדי PGs"),
        t("Erasure coding doesn't support writes above 70%", "Erasure coding לא תומך בכתיבות מעל 70%")
      ], answer: 1,
      explain: t("Full ratios are enforced per OSD. Uneven distribution lets a single OSD hit 95% while the average looks fine. ceph osd df shows it; fix with the balancer/reweight and more capacity.", "ה-full ratios נאכפים לכל OSD בנפרד. פיזור לא אחיד מאפשר ל-OSD יחיד להגיע ל-95% בזמן שהממוצע נראה בסדר. ceph osd df מראה את זה; מתקנים עם balancer/reweight ועוד קיבולת.") },
    { q: t("What is the raw-capacity overhead of an erasure-coded pool with k=4, m=2?", "מה ה-overhead על הקיבולת הגולמית של pool עם erasure coding של k=4, m=2?"),
      options: [t("1.25x", "1.25x"), t("1.5x", "1.5x"), t("2x", "2x"), t("3x", "3x")], answer: 1,
      explain: t("(k+m)/k = 6/4 = 1.5x, so 67% of raw is usable, and any 2 of the 6 chunks can be lost. Replication size=3 is 3x (33% usable).", "(k+m)/k = 6/4 = 1.5x, כלומר 67% מהגולמי שמיש, ואפשר לאבד כל 2 מתוך 6 ה-chunks. Replication עם size=3 זה 3x (33% שמיש).") },
    { q: t("On an iSCSI client the same LUN appears as /dev/sdb and /dev/sdc. What should you mount?", "על client של iSCSI אותו LUN מופיע כ-/dev/sdb וגם כ-/dev/sdc. למה צריך לעשות mount?"),
      options: [
        t("/dev/sdb, the first path", "/dev/sdb, המסלול הראשון"),
        t("Both, as a software RAID 1", "את שניהם, כ-RAID 1 בתוכנה"),
        t("The dm-multipath device, e.g. /dev/mapper/mpatha", "את התקן ה-dm-multipath, למשל /dev/mapper/mpatha"),
        t("Whichever has the lower latency today", "את זה שיש לו latency נמוך יותר היום")
      ], answer: 2,
      explain: t("Two block devices = two paths to one LUN. dm-multipath merges them and handles failover; mounting a single path loses redundancy, and a RAID 1 across them would corrupt data (it's the same disk).", "שני block devices = שני מסלולים ל-LUN אחד. dm-multipath מאחד אותם ומטפל ב-failover; mount למסלול בודד מאבד יתירות, ו-RAID 1 על שניהם ישחית נתונים (זה אותו דיסק).") },
    { q: t("You must reboot a Ceph storage node for a kernel update. What do you do first?", "אתה חייב לעשות reboot ל-node של אחסון ב-Ceph בשביל עדכון kernel. מה עושים קודם?"),
      options: [
        t("ceph osd out on all its OSDs", "ceph osd out לכל ה-OSDs שלו"),
        t("ceph osd set noout, reboot, then unset it", "ceph osd set noout, reboot, ואז unset"),
        t("Raise the full ratio to 0.99", "להעלות את ה-full ratio ל-0.99"),
        t("Stop the MONs on all nodes", "לעצור את ה-MONs בכל ה-nodes")
      ], answer: 1,
      explain: t("noout stops the cluster from marking the rebooting OSDs out after 10 minutes, so it doesn't start copying terabytes elsewhere only to move them back. Marking them out triggers exactly that rebalance.", "noout מונע מה-cluster לסמן את ה-OSDs שבאמצע reboot כ-out אחרי 10 דקות, כך שהוא לא מתחיל להעתיק terabytes למקום אחר רק כדי להחזיר אותם. סימון כ-out מפעיל בדיוק את ה-rebalance הזה.") }
  ],
  related: ["raid-levels-deep", "filesystems-compared", "k8s-storage", "storage-io", "disks-hdd-ssd-nvme", "s3-deep", "linux-disks-storage", "virtualization-deep"]
});

// ======================= LESSON 3: ansible-hands-on =======================
INFRA.lessons.push({
  id: "ansible-hands-on",
  track: "cloud",
  order: 90,
  icon: "🛠️",
  level: 2,
  minutes: 15,
  title: t("Ansible Hands-On: Inventory, Playbooks, Roles, Vault", "Ansible בפועל: inventory, playbooks, roles ו-vault"),
  tldr: t(
    "Ansible pushes desired state to servers over plain SSH with no agent: an inventory says which hosts, a playbook says what state they should be in, modules make it so idempotently (ok vs changed), handlers restart only when something changed, and serial + max_fail_percentage roll it out safely. Terraform creates the machines, cloud-init boots them, Ansible configures what lives on them.",
    "Ansible דוחף מצב רצוי לשרתים מעל SSH רגיל בלי agent: ה-inventory אומר על אילו hosts, ה-playbook אומר באיזה מצב הם צריכים להיות, המודולים מביאים אותם לשם באופן idempotent (ok מול changed), ה-handlers עושים restart רק כשמשהו השתנה, ו-serial + max_fail_percentage מגלגלים את זה בבטחה. Terraform יוצר את המכונות, cloud-init מעלה אותן, ו-Ansible מגדיר את מה שחי עליהן."
  ),
  intro: {
    en: `<p>Twelve web servers need a new nginx setting. You connect to the first one over SSH, edit the file, reload nginx, and move to the next. Around server seven you're interrupted. A week later one of the twelve behaves differently, and nobody can say which servers were changed, or how.</p>
<p>Ansible replaces that afternoon with a file that says what the servers should look like, and a command that brings all of them there. In this lesson we'll reach the servers, write a complete playbook for nginx, roll it out in batches, and learn to trust it: run it again and see that nothing changes, see a diff before a change, and keep passwords out of git. By the end you'll also know what to leave to Terraform and cloud-init.</p>`,
    he: `<p>שנים עשר שרתי web צריכים הגדרה חדשה של nginx. אתה מתחבר לראשון ב-SSH, עורך את הקובץ, עושה reload ל-nginx ועובר לבא. בערך בשרת השביעי מפריעים לך. שבוע אחר כך אחד מהשרתים מתנהג אחרת, ואף אחד לא יודע להגיד אילו שרתים שונו, ואיך.</p>
<p>Ansible מחליף את אחר הצהריים הזה בקובץ שאומר איך השרתים צריכים להיראות, ובפקודה שמביאה את כולם לשם. בשיעור הזה נגיע אל השרתים, נכתוב playbook מלא ל-nginx, נפיץ אותו בקבוצות, ונלמד לסמוך עליו: להריץ שוב ולראות ששום דבר לא משתנה, לראות diff לפני שינוי, ולהשאיר סיסמאות מחוץ ל-git. בסוף גם תדע מה להשאיר ל-Terraform ול-cloud-init.</p>`
  },
  analogy: t(
    "Ansible is a building inspector with a checklist and a master key. He doesn't move into the building (no agent); he visits over SSH, walks the checklist (playbook) room by room, and for each line asks 'is it already like this?' — if yes he ticks 'ok', if no he fixes it and writes 'changed'. If he replaced a fuse box, he flips the main breaker once at the end (handler), not after every wire. And for a 40-building complex he works through 10 buildings at a time, and stops if more than one of them catches fire (serial, max_fail_percentage).",
    "Ansible זה מפקח בנייה עם רשימת בדיקה ומפתח מאסטר. הוא לא עובר לגור בבניין (אין agent); הוא מגיע דרך SSH, עובר על הרשימה (playbook) חדר אחרי חדר, ועל כל שורה שואל 'זה כבר ככה?' — אם כן הוא מסמן 'ok', אם לא הוא מתקן וכותב 'changed'. אם הוא החליף לוח חשמל, הוא מקפיץ את המפסק הראשי פעם אחת בסוף (handler), לא אחרי כל חוט. ובמתחם של 40 בניינים הוא עובד על 10 בניינים בכל פעם, ועוצר אם יותר מאחד מהם עולה באש (serial, max_fail_percentage)."
  ),
  sections: [
    {
      h: t("Reaching the servers: SSH and an inventory", "להגיע אל השרתים: SSH ו-inventory"),
      body: t(
        `<p>The lesson on the <a href="#/lesson/iac-landscape">IaC landscape</a> placed Ansible on the map: configuration management, without a state file. Here we run it.</p>
<p>You run Ansible from a <strong>control node</strong>: your laptop, a CI runner or AWX. It needs <code>ansible-core</code>, which is Python. The servers it manages need only <strong>SSH and Python 3</strong>, with no agent to install. (Windows targets use WinRM, or SSH with PowerShell.) For each task, Ansible copies a small Python module to the host, runs it, reads back JSON and deletes it.</p>
<p>It works on 5 hosts in parallel by default (<code>forks=5</code>). For a big fleet raise that with <code>-f 50</code> or in <code>ansible.cfg</code>, and enable SSH pipelining and ControlPersist for speed.</p>
<p>First Ansible has to know which servers exist. That list is the <strong>inventory</strong>. The sample shows two kinds. In the first, a person wrote the addresses. In the second, look for what appears in place of the addresses:</p>
${PRE_INV}
<p>The second file contains a question: which instances in this region have <code>env=prod</code> and are running? The last command shows the answer, already divided into groups, so a server with the tag <code>role=web</code> is in the group <code>role_web</code>.</p>
<p>A static file is fine for a fixed fleet. In the cloud, where instances come and go, use a <strong>dynamic inventory plugin</strong>, which asks the API on every run: <code>amazon.aws.aws_ec2</code>, <code>azure.azcollection.azure_rm</code> (its file must end in <code>azure_rm.yml</code>) or <code>google.cloud.gcp_compute</code>. A new instance with the right tag is configured on the next run, and nobody edits a file. Variables for a group or for one host live next to the inventory, in <code>group_vars/</code> and <code>host_vars/</code>.</p>
<p>Now check that you can reach them. An <strong>ad-hoc command</strong> calls one module once, which is handy for checks and emergencies. Look at the difference between the two servers:</p>
${PRE_ADHOC}
<p>Ansible's <code>ping</code> isn't an ICMP ping. It logs in over SSH and runs Python, so <code>pong</code> means that the server is ready to be managed. <code>web02</code> isn't: the connection timed out, which points to the network, a firewall or a machine that's down. The last three commands run <code>uptime</code> on 20 hosts at a time, install a package with sudo (<code>-b</code>), and print facts about the operating system.</p>
<p>An ad-hoc command is still something you typed once and nobody can review. For the nginx change we want a file.</p>`,
        `<p>השיעור על <a href="#/lesson/iac-landscape">מפת ה-IaC</a> מיקם את Ansible: כלי configuration management, בלי state file. כאן נריץ אותו.</p>
<p>את Ansible מריצים מ-<strong>control node</strong>: הלפטופ שלך, runner של CI או AWX. הוא צריך <code>ansible-core</code>, שהוא Python. השרתים המנוהלים צריכים רק <strong>SSH ו-Python 3</strong>, בלי להתקין agent. (שרתי Windows משתמשים ב-WinRM, או ב-SSH עם PowerShell.) לכל task, Ansible מעתיק ל-host מודול Python קטן, מריץ אותו, קורא בחזרה JSON ומוחק אותו.</p>
<p>כברירת מחדל הוא עובד על 5 hosts במקביל (<code>forks=5</code>). בצי גדול העלה את זה עם <code>-f 50</code> או ב-<code>ansible.cfg</code>, והפעל SSH pipelining ו-ControlPersist בשביל מהירות.</p>
<p>קודם Ansible צריך לדעת אילו שרתים קיימים. הרשימה הזאת היא ה-<strong>inventory</strong>. בדוגמה יש שני סוגים. בראשון מישהו כתב את הכתובות בעצמו. בשני, חפש מה מופיע במקום הכתובות:</p>
${PRE_INV}
<p>הקובץ השני מכיל שאלה: אילו instances ב-region הזה מסומנים ב-<code>env=prod</code> ורצים כרגע? הפקודה האחרונה מראה את התשובה, כבר מחולקת לקבוצות, ולכן שרת עם ה-tag <code>role=web</code> נמצא בקבוצה <code>role_web</code>.</p>
<p>קובץ סטטי מספיק לצי קבוע. בענן, שבו instances באים והולכים, משתמשים ב-<strong>dynamic inventory plugin</strong> ששואל את ה-API בכל ריצה: <code>amazon.aws.aws_ec2</code>, או <code>azure.azcollection.azure_rm</code> (שם הקובץ שלו חייב להסתיים ב-<code>azure_rm.yml</code>), או <code>google.cloud.gcp_compute</code>. instance חדש עם ה-tag הנכון מוגדר כבר בריצה הבאה, ואף אחד לא עורך קובץ. משתנים של קבוצה או של host אחד יושבים ליד ה-inventory, בתיקיות <code>group_vars/</code> ו-<code>host_vars/</code>.</p>
<p>עכשיו בדוק שאתה מצליח להגיע אליהם. <strong>פקודת ad-hoc</strong> קוראת למודול אחד פעם אחת, וזה נוח לבדיקות ולמקרי חירום. שים לב להבדל בין שני השרתים:</p>
${PRE_ADHOC}
<p>ה-<code>ping</code> של Ansible הוא לא ping של ICMP. הוא מתחבר ב-SSH ומריץ Python, ולכן <code>pong</code> אומר שהשרת מוכן לניהול. השרת <code>web02</code> לא מוכן: החיבור קיבל timeout, וזה מצביע על הרשת, על firewall או על מכונה שלא עובדת. שלוש הפקודות האחרונות מריצות <code>uptime</code> על 20 hosts בכל פעם, מתקינות חבילה עם sudo (<code>-b</code>), ומדפיסות facts על מערכת ההפעלה.</p>
<p>פקודת ad-hoc היא עדיין משהו שהקלדת פעם אחת ואף אחד לא יכול לעשות לו review. בשביל השינוי של nginx אנחנו רוצים קובץ.</p>`
      )
    },
    {
      h: t("The nginx change as a playbook", "השינוי של nginx בתור playbook"),
      body: t(
        `<p>That file is a <strong>playbook</strong>. It holds a list of <strong>plays</strong>. A play connects a group of hosts to an ordered list of <strong>tasks</strong>, and each task calls one <strong>module</strong> with arguments. There's also a special kind of task, a <strong>handler</strong>. It runs only if another task notified it, and only once, at the end of the play (or at <code>meta: flush_handlers</code>).</p>
<p>Here is our change from start to finish. As you read, notice that every task describes a state ("nginx is present", "is started") and not an action, and find the task that notifies the handler:</p>
${PRE_PLAYBOOK}
<p>The configuration itself comes from a template in the <strong>Jinja2</strong> language. Look at the loop in the middle:</p>
${PRE_TEMPLATE}
<p>The list of backends isn't written anywhere by hand. The loop goes over the <code>app</code> group of the inventory and takes the address of each host, so when you add an app server to the inventory, the next run updates nginx.</p>
<p>Now run it twice, and compare the <code>changed</code> column:</p>
${PRE_RECAP}
<p>On the first run three things changed: the package was installed, the file was written and the handler ran. On the second run nothing did. The <code>template</code> module rendered the file, compared it with the one on disk, found no difference, and so didn't write it or notify the handler.</p>
<p>Two small lines in the playbook prevent big trouble. <code>validate</code> runs <code>nginx -t</code> on a temporary file before it replaces the real one, so a broken configuration never lands on the server. And the handler uses <code>reloaded</code>, not <code>restarted</code>, which keeps existing connections alive.</p>
<p>The next protection is against changing all the servers at once. <code>serial</code> splits the hosts into batches. It can be a number, a percentage, or a ramp like <code>[1, 5, "25%"]</code> that starts with one canary. <code>max_fail_percentage</code> stops the rollout when more than that share of a batch fails. It means "more than": with 4 hosts in a batch and a limit of 25%, one failure doesn't stop the run, and two do.</p>
<p>For a service behind a load balancer, add <code>pre_tasks</code> that take each host out of it (with <code>delegate_to</code> the LB, or a cloud API module) and <code>post_tasks</code> that wait for a health check before returning it. If a partial rollout is worse than none, <code>any_errors_fatal: true</code> stops everything at the first failure.</p>
<blockquote>💡 Real world: <code>serial: [1, "10%", "50%"]</code> plus a <code>uri</code> health-check task with <code>retries: 10, delay: 6, until: result.status == 200</code> is a complete canary deploy for a fleet of VMs, with no extra tool.</blockquote>
<p>All of this rests on that second run with <code>changed=0</code>. Does every playbook behave this way?</p>`,
        `<p>הקובץ הזה הוא <strong>playbook</strong>. יש בו רשימה של <strong>plays</strong>. כל play מחבר קבוצה של hosts לרשימה מסודרת של <strong>tasks</strong>, וכל task קורא ל-<strong>module</strong> אחד עם ארגומנטים. יש גם סוג מיוחד של task, שנקרא <strong>handler</strong>. הוא רץ רק אם task אחר עשה לו notify, ורק פעם אחת, בסוף ה-play (או ב-<code>meta: flush_handlers</code>).</p>
<p>הנה השינוי שלנו מההתחלה ועד הסוף. בזמן הקריאה שים לב שכל task מתאר מצב ("nginx מותקן", "nginx רץ") ולא פעולה, ומצא את ה-task שעושה notify ל-handler:</p>
${PRE_PLAYBOOK}
<p>הקונפיגורציה עצמה מגיעה מ-template בשפת <strong>Jinja2</strong>. הסתכל על הלולאה שבאמצע:</p>
${PRE_TEMPLATE}
<p>רשימת ה-backends לא כתובה ידנית בשום מקום. הלולאה עוברת על הקבוצה <code>app</code> מה-inventory ולוקחת את הכתובת של כל host. לכן כשאתה מוסיף שרת app ל-inventory, הריצה הבאה מעדכנת את nginx.</p>
<p>עכשיו הרץ פעמיים, והשווה את העמודה <code>changed</code>:</p>
${PRE_RECAP}
<p>בריצה הראשונה השתנו שלושה דברים: החבילה הותקנה, הקובץ נכתב וה-handler רץ. בריצה השנייה לא השתנה כלום. המודול <code>template</code> רינדר את הקובץ, השווה אותו לזה שעל הדיסק, לא מצא הבדל, ולכן לא כתב אותו ולא עשה notify ל-handler.</p>
<p>שתי שורות קטנות ב-playbook מונעות צרות גדולות. <code>validate</code> מריץ <code>nginx -t</code> על קובץ זמני לפני שהוא מחליף את האמיתי, ולכן קונפיגורציה שבורה אף פעם לא מגיעה לשרת. וה-handler משתמש ב-<code>reloaded</code> ולא ב-<code>restarted</code>, וכך ה-connections הקיימים נשארים בחיים.</p>
<p>ההגנה הבאה היא מפני שינוי של כל השרתים בבת אחת. <code>serial</code> מחלק את ה-hosts לקבוצות (batches). הוא יכול להיות מספר, אחוז, או הדרגה כמו <code>[1, 5, "25%"]</code> שמתחילה ב-canary אחד. <code>max_fail_percentage</code> עוצר את ההפצה כשיותר מהחלק הזה של ה-batch נכשל. הכוונה היא באמת "יותר מ": עם 4 hosts ב-batch וסף של 25%, כישלון אחד לא עוצר את הריצה, ושניים כן.</p>
<p>בשירות שנמצא מאחורי load balancer, הוסף <code>pre_tasks</code> שמוציאים ממנו כל host (עם <code>delegate_to</code> ל-LB, או עם מודול של ה-API בענן), ו-<code>post_tasks</code> שמחכים ל-health check לפני שמחזירים אותו. אם הפצה חלקית גרועה יותר מכלום, <code>any_errors_fatal: true</code> עוצר הכול בכישלון הראשון.</p>
<blockquote>💡 מהשטח: <code>serial: [1, "10%", "50%"]</code> יחד עם task של <code>uri</code> ל-health check, עם <code>retries: 10, delay: 6, until: result.status == 200</code>, הוא canary deploy שלם לצי של VMs, בלי שום כלי נוסף.</blockquote>
<p>כל זה נשען על אותה ריצה שנייה עם <code>changed=0</code>. האם כל playbook מתנהג ככה?</p>`
      )
    },
    {
      h: t("The second run must change nothing", "הריצה השנייה לא אמורה לשנות כלום"),
      body: t(
        `<p>No, only if you write it that way. The property has a name, <strong>idempotence</strong>: running twice leaves the same result as running once, and the second run reports <code>changed=0</code>. It's what lets you run a playbook every hour from CI to correct drift without fear.</p>
<p>Most modules give it to you, because they check the current state before acting: <code>apt</code>, <code>copy</code>, <code>template</code>, <code>lineinfile</code>, <code>user</code>, <code>service</code>, <code>systemd</code>. The exceptions are <code>command</code> and <code>shell</code>. They can't know what your command does, so they always report <code>changed</code>, and they're skipped in check mode.</p>
<p>Compare the first two tasks, which add the same line to a file. What will each one do on the tenth run?</p>
${PRE_IDEMP}
<p>The first one adds the line ten times. The second checks whether the line is there, and adds it once. When no module fits and you have to use <code>command</code>, the last two tasks show how to tell Ansible what to think: <code>creates</code> skips the command if a file already exists, and <code>changed_when: false</code> marks a command that only reads.</p>
<p>The result of each task is one of a few statuses. After a run, this is what the summary line is telling you:</p>
<table><tr><th>Status</th><th>Meaning</th></tr>
<tr><td><code>ok</code></td><td>Already in desired state, nothing done</td></tr>
<tr><td><code>changed</code></td><td>Ansible modified the host (and notified handlers)</td></tr>
<tr><td><code>skipped</code></td><td><code>when:</code> was false, or check mode on an unsupported module</td></tr>
<tr><td><code>failed</code> / <code>unreachable</code></td><td>Task error / SSH or auth failed — the host is dropped from the rest of the play</td></tr>
<tr><td><code>rescued</code> / <code>ignored</code></td><td>Handled by a <code>block/rescue</code> / <code>ignore_errors: true</code></td></tr></table>
<p>A <code>changed</code> that returns on every run is worth investigating. Either a task isn't idempotent, or something else on the server keeps undoing it.</p>
<p>One more thing can surprise you between runs: the value of a <strong>variable</strong>. Ansible has 22 levels of precedence, but you'll meet only a few. From low to high: role <code>defaults/</code> → inventory vars → <code>group_vars/all</code> → <code>group_vars/&lt;group&gt;</code> → <code>host_vars/&lt;host&gt;</code> → play <code>vars</code> → role <code>vars/</code> → <code>set_fact</code> or <code>register</code> → <strong>extra vars (<code>-e</code>), which always win</strong>.</p>
<p>As a rule of thumb, put values that people may tune in the role's defaults, and differences between environments in group_vars. Keep role <code>vars/</code> for things nobody should override. When a value looks wrong, <code>ansible-inventory --host web01</code> shows the merged result of the inventory variables.</p>
<p>The nginx playbook now works and can be repeated. Next month another team wants it too, with a password inside. How do you share it?</p>`,
        `<p>לא, רק אם כותבים אותו ככה. לתכונה הזאת יש שם, <strong>idempotence</strong>: להריץ פעמיים משאיר אותה תוצאה כמו להריץ פעם אחת, והריצה השנייה מדווחת <code>changed=0</code>. זה מה שמאפשר להריץ playbook כל שעה מתוך CI כדי לתקן drift, בלי לפחד.</p>
<p>רוב המודולים נותנים לך את זה, כי הם בודקים את המצב הקיים לפני שהם פועלים: <code>apt</code>, <code>copy</code>, <code>template</code>, <code>lineinfile</code>, <code>user</code>, <code>service</code> וגם <code>systemd</code>. היוצאים מן הכלל הם <code>command</code> ו-<code>shell</code>. הם לא יכולים לדעת מה הפקודה שלך עושה, ולכן הם תמיד מדווחים <code>changed</code>, ומדולגים ב-check mode.</p>
<p>השווה את שני ה-tasks הראשונים, שמוסיפים את אותה שורה לקובץ. מה יעשה כל אחד מהם בריצה העשירית?</p>
${PRE_IDEMP}
<p>הראשון מוסיף את השורה עשר פעמים. השני בודק אם השורה קיימת, ומוסיף אותה פעם אחת. כשאין מודול מתאים וחייבים להשתמש ב-<code>command</code>, שני ה-tasks האחרונים מראים איך להסביר ל-Ansible מה לחשוב: <code>creates</code> מדלג על הפקודה אם קובץ מסוים כבר קיים, ו-<code>changed_when: false</code> מסמן פקודה שרק קוראת.</p>
<p>התוצאה של כל task היא אחד מכמה סטטוסים. אחרי ריצה, זה מה ששורת הסיכום מספרת לך:</p>
<table><tr><th>סטטוס</th><th>משמעות</th></tr>
<tr><td><code>ok</code></td><td>כבר במצב הרצוי, לא נעשה כלום</td></tr>
<tr><td><code>changed</code></td><td>Ansible שינה את ה-host (ועשה notify ל-handlers)</td></tr>
<tr><td><code>skipped</code></td><td>ה-<code>when:</code> היה false, או check mode על מודול שלא תומך בו</td></tr>
<tr><td><code>failed</code> / <code>unreachable</code></td><td>שגיאה ב-task / כישלון SSH או אימות — ה-host יוצא משאר ה-play</td></tr>
<tr><td><code>rescued</code> / <code>ignored</code></td><td>טופל ע"י <code>block/rescue</code> / <code>ignore_errors: true</code></td></tr></table>
<p><code>changed</code> שחוזר בכל ריצה שווה בדיקה. או שיש task שהוא לא idempotent, או שמשהו אחר בשרת מבטל אותו כל הזמן.</p>
<p>עוד דבר יכול להפתיע אותך בין ריצות: הערך של <strong>משתנה</strong>. ל-Ansible יש 22 רמות קדימות, אבל תפגוש רק כמה מהן. מהנמוכה לגבוהה: ה-<code>defaults/</code> של role ← משתני inventory ← <code>group_vars/all</code> ← <code>group_vars/&lt;group&gt;</code> ← <code>host_vars/&lt;host&gt;</code> ← ה-<code>vars</code> של play ← ה-<code>vars/</code> של role ← <code>set_fact</code> או <code>register</code> ← <strong>extra vars (<code>-e</code>), שתמיד מנצחים</strong>.</p>
<p>ככלל אצבע, שים ערכים שאנשים עשויים לכוונן ב-defaults של ה-role, והבדלים בין סביבות ב-group_vars. השאר את <code>vars/</code> של role לדברים שאף אחד לא אמור לדרוס. כשערך נראה שגוי, <code>ansible-inventory --host web01</code> מראה את התוצאה הממוזגת של משתני ה-inventory.</p>
<p>ה-playbook של nginx עובד, ואפשר לחזור עליו. בחודש הבא גם צוות אחר רוצה אותו, עם סיסמה בפנים. איך משתפים אותו?</p>`
      )
    },
    {
      h: t("From one playbook to something a team can use", "מ-playbook אחד למשהו שצוות יכול להשתמש בו"),
      body: t(
        `<p>You package it. A <strong>role</strong> collects tasks, handlers, templates, files and defaults in a fixed directory layout, so another playbook can use the whole thing by name. <strong>Collections</strong> are the format in which modules, plugins and roles are distributed, each with a namespace: <code>amazon.aws</code>, <code>community.general</code>, <code>kubernetes.core</code>. They're published on <strong>Ansible Galaxy</strong> (certified content is on Automation Hub).</p>
<p>In your tasks call modules by their full name, such as <code>ansible.builtin.copy</code>, so it's always clear where they come from. The sample shows the layout of a role, and then <code>requirements.yml</code>, which pins the versions of what you take from others:</p>
${PRE_ROLE}
<p>The directory you'll open most is <code>defaults/</code>, because it's the list of things a user of the role may change. The last command tests the role, and we'll return to it in a moment.</p>
<p><strong>The password.</strong> It can't be in plain text in git. <code>ansible-vault</code> encrypts whole files or single values with AES-256, and decrypts them at run time with a password file, a prompt or a vault ID per environment. In bigger setups, look the secret up at run time (<code>community.hashi_vault</code>, or the <code>amazon.aws.aws_secret</code> lookup), so nothing sensitive is in git at all. Mark tasks that could print secrets with <code>no_log: true</code>.</p>
<p>The next sample encrypts a password and then shows the command I'd run before every change in production, <code>--check --diff</code>. Find the line that will change:</p>
${PRE_VAULT}
<p>The diff says that one line in one file will change, and nothing has been touched yet. <code>--limit</code> and <code>--tags</code> narrow a run to certain hosts or tasks.</p>
<p><strong>Tests.</strong> <code>ansible-lint</code> in CI catches bad habits: shell in place of a module, short module names, a missing <code>changed_when</code>. <strong>Molecule</strong> goes further. It creates throwaway containers or VMs (Docker, Podman, EC2), runs your role (<code>converge</code>), and runs it <em>again</em>, failing if anything reports changed (<code>idempotence</code>). Then it checks the result (<code>verify</code>) and destroys everything.</p>
<p><strong>A place to run it.</strong> When many people run playbooks, their laptops are the wrong place. <strong>Red Hat Ansible Automation Platform</strong> (AAP) puts a web UI and an API around ansible-playbook, with job templates, RBAC, schedules, surveys, inventories synced from clouds and a log of every run. Credentials are stored encrypted, so people can run a job without seeing the SSH key. Execution Environments are container images with pinned versions of ansible-core and collections.</p>
<p><strong>AWX</strong> is its open-source upstream. Its releases have been paused since July 2024 during a large refactoring, so many teams pay for AAP or simply run playbooks from a CI pipeline.</p>
<p>The last question is what Ansible should <em>not</em> do. Compare the column "Owns" with the column "State":</p>
<table><tr><th>Tool</th><th>Owns</th><th>When it runs</th><th>State</th></tr>
<tr><td><strong>Terraform/OpenTofu</strong></td><td>Cloud resources: VPC, VMs, LBs, DNS, IAM, managed DBs</td><td>On change (plan/apply)</td><td>State file; knows what to delete</td></tr>
<tr><td><strong>cloud-init</strong></td><td>First boot of one instance: users, SSH keys, packages, write files, run a bootstrap</td><td>Once, at boot, on the machine itself</td><td>None (per-instance)</td></tr>
<tr><td><strong>Ansible</strong></td><td>What runs on existing hosts: packages, config files, services, users, OS hardening, app deploys, network devices</td><td>On demand / scheduled, pushed over SSH</td><td>None; the host is the state</td></tr>
<tr><td>Packer (+ Ansible)</td><td>Golden images with everything baked in</td><td>At image build time</td><td>The image</td></tr></table>
<p>Ansible has no state file, so if you delete a task that created a server, the server stays. That's why Terraform creates and removes the machines, cloud-init handles their first boot, and Ansible looks after what runs on them.</p>
<blockquote>⚠️ Production tip: if you can, bake images with Packer and Ansible and boot them with cloud-init (immutable servers). Keep live Ansible runs for what really changes in place: on-prem fleets, network gear, databases and drift correction. A 40-minute playbook in the middle of an autoscaling event is how scale-ups fail.</blockquote>
<p>Back to the twelve servers. The change is now a template in git that a colleague can review. You run it with <code>--check --diff</code> on one server, then for real with <code>serial</code>, and a second run shows <code>changed=0</code> on all of them. If you're interrupted at server seven, you simply run it again. Remember three things: describe a state and not steps, prefer a module over <code>shell</code>, and never touch the whole fleet at once. For the machines themselves, continue with <a href="#/lesson/cloud-iac">infrastructure as code</a>, and for safer rollouts of any kind see <a href="#/lesson/release-engineering">release engineering</a>.</p>`,
        `<p>אורזים אותו. <strong>role</strong> אוסף tasks, handlers, templates, קבצים ו-defaults במבנה תיקיות קבוע, וכך playbook אחר יכול להשתמש בהכול לפי שם. <strong>Collections</strong> הם הפורמט שבו מפיצים modules, plugins ו-roles, כל אחד עם namespace: <code>amazon.aws</code>, <code>community.general</code> או <code>kubernetes.core</code>. הם מתפרסמים ב-<strong>Ansible Galaxy</strong> (ותוכן מאושר נמצא ב-Automation Hub).</p>
<p>ב-tasks שלך קרא למודולים בשם המלא, למשל <code>ansible.builtin.copy</code>, כדי שתמיד יהיה ברור מאיפה הם מגיעים. הדוגמה מראה את המבנה של role, ואחריו את <code>requirements.yml</code>, שמקבע את הגרסאות של מה שאתה לוקח מאחרים:</p>
${PRE_ROLE}
<p>התיקייה שתפתח הכי הרבה היא <code>defaults/</code>, כי היא הרשימה של מה שמותר למשתמש ב-role לשנות. הפקודה האחרונה בודקת את ה-role, ועוד רגע נחזור אליה.</p>
<p><strong>הסיסמה.</strong> היא לא יכולה להופיע גלויה ב-git. הכלי <code>ansible-vault</code> מצפין קבצים שלמים או ערכים בודדים ב-AES-256, ומפענח אותם בזמן ריצה בעזרת קובץ סיסמה, prompt או vault ID לכל סביבה. בהתקנות גדולות עדיף לשלוף את הסוד בזמן ריצה (עם <code>community.hashi_vault</code>, או עם ה-lookup <code>amazon.aws.aws_secret</code>), וכך שום דבר רגיש לא נמצא ב-git. סמן tasks שעלולים להדפיס סודות עם <code>no_log: true</code>.</p>
<p>הדוגמה הבאה מצפינה סיסמה, ואז מראה את הפקודה שהייתי מריץ לפני כל שינוי בפרודקשן, <code>--check --diff</code>. מצא את השורה שתשתנה:</p>
${PRE_VAULT}
<p>ה-diff אומר ששורה אחת בקובץ אחד תשתנה, ובינתיים שום דבר לא נגע בשרת. הדגלים <code>--limit</code> ו-<code>--tags</code> מצמצמים ריצה ל-hosts או ל-tasks מסוימים.</p>
<p><strong>בדיקות.</strong> <code>ansible-lint</code> ב-CI תופס הרגלים רעים: shell במקום מודול, שמות מודולים קצרים, <code>changed_when</code> חסר. <strong>Molecule</strong> הולך צעד נוסף. הוא יוצר containers או VMs זמניים (Docker, Podman או EC2), מריץ את ה-role שלך (<code>converge</code>), ומריץ אותו <em>שוב</em> ונכשל אם משהו מדווח changed (<code>idempotence</code>). אחר כך הוא בודק את התוצאה (<code>verify</code>) ומוחק הכול.</p>
<p><strong>מקום להריץ בו.</strong> כשהרבה אנשים מריצים playbooks, הלפטופים שלהם הם המקום הלא נכון. <strong>Red Hat Ansible Automation Platform</strong> (בקיצור AAP) עוטף את ansible-playbook ב-web UI וב-API, עם job templates, RBAC, תזמונים, surveys, inventories שמסונכרנים מהענן ולוג של כל ריצה. ה-credentials נשמרים מוצפנים, ולכן אפשר להריץ job בלי לראות את מפתח ה-SSH. Execution Environments הם container images עם גרסאות מקובעות של ansible-core ושל collections.</p>
<p><strong>AWX</strong> הוא ה-upstream שלו בקוד פתוח. השחרורים שלו מושהים מאז יולי 2024 בזמן refactoring גדול, ולכן הרבה צוותים משלמים על AAP, או פשוט מריצים playbooks מתוך pipeline של CI.</p>
<p>השאלה האחרונה היא מה Ansible <em>לא</em> אמור לעשות. השווה את העמודה "אחראי על" לעמודה "State":</p>
<table><tr><th>כלי</th><th>אחראי על</th><th>מתי רץ</th><th>State</th></tr>
<tr><td><strong>Terraform/OpenTofu</strong></td><td>משאבי ענן: VPC, VMs, LBs, DNS, IAM, מסדי נתונים מנוהלים</td><td>כשיש שינוי (plan/apply)</td><td>State file; יודע מה למחוק</td></tr>
<tr><td><strong>cloud-init</strong></td><td>ה-boot הראשון של instance: משתמשים, מפתחות SSH, חבילות, כתיבת קבצים, הרצת bootstrap</td><td>פעם אחת, ב-boot, על המכונה עצמה</td><td>אין (לכל instance)</td></tr>
<tr><td><strong>Ansible</strong></td><td>מה שרץ על hosts קיימים: חבילות, קבצי config, שירותים, משתמשים, הקשחת OS, deploy של אפליקציות, רכיבי רשת</td><td>לפי דרישה או מתוזמן, ב-push מעל SSH</td><td>אין; ה-host הוא ה-state</td></tr>
<tr><td>Packer (+ Ansible)</td><td>Golden images שהכל אפוי בתוכם</td><td>בזמן בניית ה-image</td><td>ה-image</td></tr></table>
<p>ל-Ansible אין state file, ולכן אם תמחק task שיצר שרת, השרת יישאר. בגלל זה Terraform יוצר ומוחק את המכונות, cloud-init מטפל ב-boot הראשון שלהן, ו-Ansible דואג למה שרץ עליהן.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אפשר, אפה images עם Packer ו-Ansible והעלה אותם עם cloud-init (שרתים immutable). השאר ריצות חיות של Ansible למה שבאמת משתנה במקום: צי on-prem, ציוד רשת, מסדי נתונים ותיקון drift. playbook של 40 דקות באמצע אירוע autoscaling הוא הדרך שבה scale-up נכשל.</blockquote>
<p>נחזור לשנים עשר השרתים. השינוי הוא עכשיו template ב-git, שעמית יכול לעשות לו review. אתה מריץ אותו עם <code>--check --diff</code> על שרת אחד, אחר כך באמת עם <code>serial</code>, וריצה שנייה מראה <code>changed=0</code> על כולם. אם מפריעים לך בשרת השביעי, אתה פשוט מריץ שוב. זכור שלושה דברים: תאר מצב ולא צעדים, העדף מודול על פני <code>shell</code>, ואף פעם אל תיגע בכל הצי בבת אחת. בשביל המכונות עצמן המשך ל<a href="#/lesson/cloud-iac">תשתית כקוד</a>, ובשביל הפצות בטוחות יותר מכל סוג ראה את השיעור על <a href="#/lesson/release-engineering">release engineering</a>.</p>`
      )
    }
  ],
  diagram: "control node (laptop / CI / AWX)\n  ansible-playbook -i inventory site.yml\n     | SSH (forks=N in parallel), copy module -> run -> JSON back\n     v\n [web01] [web02] [web03] [web04]   serial: 25% -> one batch at a time\n   task: apt nginx        -> ok / changed\n   task: template conf    -> changed -> notify handler\n   handler: reload nginx  (once, end of play)\nTerraform = creates hosts | cloud-init = first boot | Ansible = config on hosts",
  handsOn: [
    { cmd: "ansible all -i inventory/prod.ini -m ansible.builtin.ping -f 20", what: t("Check SSH + Python connectivity to every host in parallel.", "לבדוק חיבור SSH ו-Python לכל ה-hosts במקביל.") },
    { cmd: "ansible-inventory -i inventory/aws_ec2.yml --graph && ansible-inventory -i inventory/prod.ini --host web01", what: t("See the groups a dynamic inventory builds and the merged variables of one host.", "לראות את ה-groups ש-dynamic inventory בונה ואת המשתנים הממוזגים של host אחד.") },
    { cmd: "ansible-playbook -i inventory/prod.ini site.yml --check --diff --limit web01", what: t("Dry-run against one host and see the exact file diffs before touching anything.", "להריץ dry-run על host אחד ולראות את ה-diffs המדויקים בקבצים לפני שנוגעים במשהו.") },
    { cmd: "ansible-playbook -i inventory/prod.ini site.yml && ansible-playbook -i inventory/prod.ini site.yml | tail -4", what: t("Run twice: the second PLAY RECAP should show changed=0 — your idempotence test.", "להריץ פעמיים: ב-PLAY RECAP השני צריך להופיע changed=0 — זו בדיקת ה-idempotence שלך.") },
    { cmd: "ansible-vault encrypt_string 'S3cr3t!' --name db_password", what: t("Encrypt one secret inline for a vars file.", "להצפין סוד בודד inline בשביל קובץ vars.") }
  ],
  mnemonic: t(
    "\"SSH, state, second run\": agentless over SSH, describe state not steps, and the second run must say changed=0.",
    "\"SSH, state, ריצה שנייה\": בלי agent מעל SSH, מתארים מצב ולא צעדים, והריצה השנייה חייבת להגיד changed=0."
  ),
  pitfalls: [
    t("Writing playbooks as shell scripts in YAML (command/shell everywhere): always 'changed', no check mode, handlers fire every run, and drift correction becomes impossible.", "לכתוב playbooks כסקריפטי shell בתוך YAML (command/shell בכל מקום): תמיד 'changed', אין check mode, ה-handlers רצים בכל ריצה, ותיקון drift נהיה בלתי אפשרי."),
    t("Running against the whole fleet with no serial: one bad template restarts nginx on every host at once. Use serial, max_fail_percentage and validate.", "להריץ על כל הצי בלי serial: template אחד שבור עושה restart ל-nginx על כל ה-hosts בבת אחת. משתמשים ב-serial, max_fail_percentage ו-validate."),
    t("Using Ansible to create and delete cloud infrastructure at scale: no state means removed tasks don't delete resources — that's Terraform's job.", "להשתמש ב-Ansible כדי ליצור ולמחוק תשתית ענן בסקייל: בלי state, הסרה של tasks לא מוחקת משאבים — זה התפקיד של Terraform."),
    t("Committing secrets in plain group_vars, or printing them in logs: use ansible-vault or a secrets lookup, and no_log: true on sensitive tasks.", "לעשות commit לסודות בתוך group_vars גלויים, או להדפיס אותם ללוגים: משתמשים ב-ansible-vault או ב-lookup של סודות, ו-no_log: true על tasks רגישים.")
  ],
  interview: [
    { q: t("What does idempotent mean in Ansible and how do you enforce it?", "מה זה idempotent ב-Ansible ואיך אוכפים את זה?"),
      a: t("Running the playbook again on a converged host changes nothing and reports changed=0. Use state-aware modules (package, template, lineinfile, service) instead of command/shell; when you must use command, add creates/removes or changed_when/failed_when; trigger restarts via handlers. Enforce it in CI with Molecule's idempotence step (second converge must report no changes).", "להריץ את ה-playbook שוב על host שכבר במצב הרצוי לא משנה כלום ומדווח changed=0. משתמשים במודולים שמכירים state (package, template, lineinfile, service) במקום command/shell; כשחייבים command, מוסיפים creates/removes או changed_when/failed_when; ועושים restart דרך handlers. אוכפים ב-CI עם שלב ה-idempotence של Molecule (ה-converge השני חייב לדווח שאין שינויים).") },
    { q: t("How would you roll a config change to 200 web servers safely with Ansible?", "איך היית מגלגל שינוי config ל-200 שרתי web בבטחה עם Ansible?"),
      a: t("Lint + Molecule in CI, then --check --diff on a sample host. In the play: serial: [1, '10%', '25%'] for a canary ramp, max_fail_percentage to abort on failures, template with validate, handler doing reload, pre_tasks to drain the host from the LB and post_tasks with a uri health check (retries/until) before re-adding it. Run from AWX/CI so it's logged and repeatable.", "Lint ו-Molecule ב-CI, ואז --check --diff על host לדוגמה. ב-play: serial: [1, '10%', '25%'] להדרגת canary, max_fail_percentage כדי לעצור על כישלונות, template עם validate, handler שעושה reload, pre_tasks שמוציאים את ה-host מה-LB ו-post_tasks עם health check של uri (retries/until) לפני שמחזירים אותו. מריצים מ-AWX או מ-CI כדי שזה יהיה מתועד ושחזור.") },
    { q: t("Terraform, cloud-init and Ansible — who does what?", "Terraform, cloud-init ו-Ansible — מי עושה מה?"),
      a: t("Terraform provisions and tracks cloud resources with state (and deletes what you remove). cloud-init runs once on first boot inside the instance for bootstrap (users, keys, packages, register with config management). Ansible configures software on existing hosts repeatedly over SSH, and often bakes golden images with Packer. Overlap exists, but using each for its strength avoids stateless infra and slow boots.", "Terraform מקים ועוקב אחרי משאבי ענן עם state (ומוחק את מה שהסרת). cloud-init רץ פעם אחת ב-boot הראשון בתוך ה-instance בשביל bootstrap (משתמשים, מפתחות, חבילות, רישום ל-configuration management). Ansible מגדיר תוכנה על hosts קיימים שוב ושוב מעל SSH, והרבה פעמים אופה golden images עם Packer. יש חפיפה, אבל להשתמש בכל אחד לפי החוזקה שלו חוסך תשתית בלי state ו-boots איטיים.") }
  ],
  quiz: [
    { q: t("A task uses ansible.builtin.shell to append a line to a file. What happens on the second run?", "Task משתמש ב-ansible.builtin.shell כדי להוסיף שורה לקובץ. מה קורה בריצה השנייה?"),
      options: [
        t("Ansible detects the line exists and reports ok", "Ansible מזהה שהשורה קיימת ומדווח ok"),
        t("The line is appended again and the task reports changed", "השורה מתווספת שוב וה-task מדווח changed"),
        t("The task is skipped automatically", "ה-task מדולג אוטומטית"),
        t("Ansible fails because shell is deprecated", "Ansible נכשל כי shell הוא deprecated")
      ], answer: 1,
      explain: t("shell/command have no idea what the command does, so they run every time and report changed — here creating a duplicate line. lineinfile is the idempotent module for this.", "ל-shell/command אין מושג מה הפקודה עושה, אז הם רצים כל פעם ומדווחים changed — כאן זה יוצר שורה כפולה. lineinfile הוא המודול ה-idempotent לזה.") },
    { q: t("When does a handler notified by three different tasks run?", "מתי רץ handler שקיבל notify משלושה tasks שונים?"),
      options: [
        t("Three times, right after each notifying task", "שלוש פעמים, מיד אחרי כל task שעשה notify"),
        t("Once, at the end of the play (or at flush_handlers), and only if at least one of them reported changed", "פעם אחת, בסוף ה-play (או ב-flush_handlers), ורק אם לפחות אחד מהם דיווח changed"),
        t("Every run, regardless of changes", "בכל ריצה, בלי קשר לשינויים"),
        t("Only in check mode", "רק ב-check mode")
      ], answer: 1,
      explain: t("Handlers are de-duplicated and deferred: they run once per play at the end, triggered only by tasks that actually changed something.", "Handlers עוברים de-dup ונדחים: הם רצים פעם אחת לכל play בסוף, ורק אם tasks באמת שינו משהו.") },
    { q: t("Which variable source has the highest precedence?", "לאיזה מקור משתנים יש את הקדימות הגבוהה ביותר?"),
      options: [
        t("Role defaults/main.yml", "defaults/main.yml של role"),
        t("host_vars/web01.yml", "host_vars/web01.yml"),
        t("Play vars:", "vars: של ה-play"),
        t("Extra vars passed with -e", "Extra vars שמועברים עם -e")
      ], answer: 3,
      explain: t("Extra vars (-e) always win. Role defaults are the lowest, designed to be overridden by inventory/group_vars/host_vars.", "Extra vars (-e) תמיד מנצחים. ה-defaults של role הם הנמוכים ביותר, ותוכננו כדי שידרסו אותם ע\"י inventory/group_vars/host_vars.") },
    { q: t("You need to create a VPC, subnets and 20 EC2 instances, then install and configure nginx on them. Best split?", "צריך ליצור VPC, subnets ו-20 instances של EC2, ואז להתקין ולהגדיר עליהם nginx. מה החלוקה הנכונה?"),
      options: [
        t("Ansible for everything", "Ansible להכל"),
        t("cloud-init for the VPC, Terraform for nginx", "cloud-init ל-VPC, Terraform ל-nginx"),
        t("Terraform for VPC/subnets/instances, Ansible (or a baked image + cloud-init) for nginx config", "Terraform ל-VPC/subnets/instances, Ansible (או image אפוי + cloud-init) להגדרת nginx"),
        t("Molecule for the infrastructure, AWX for the instances", "Molecule לתשתית, AWX ל-instances")
      ], answer: 2,
      explain: t("Terraform holds state for cloud resources (and can delete them); Ansible or an image-bake pipeline handles what runs on the hosts. cloud-init only runs inside an instance at boot.", "Terraform מחזיק state למשאבי ענן (ויכול למחוק אותם); Ansible או pipeline של אפיית image מטפלים במה שרץ על ה-hosts. cloud-init רץ רק בתוך instance ב-boot.") }
  ],
  related: ["iac-landscape", "cloud-iac", "linux-ssh-remote", "staff-terraform-at-scale", "release-engineering", "linux-systemd-logs"]
});

// ======================= GLOSSARY =======================
INFRA.glossary.push(
  { term: "KVM", track: "foundations", lesson: "virtualization-deep",
    def: t("Kernel-based Virtual Machine: Linux kernel module (since 2.6.20) that uses VT-x/AMD-V to turn Linux into a Type 1 hypervisor; QEMU provides the devices, libvirt the management. Basis of AWS Nitro, GCP, Proxmox, OpenStack.", "Kernel-based Virtual Machine: מודול של ה-kernel של Linux (מאז 2.6.20) שמשתמש ב-VT-x/AMD-V כדי להפוך את Linux ל-hypervisor מסוג 1; QEMU מספק את ההתקנים ו-libvirt את הניהול. הבסיס של AWS Nitro, GCP, Proxmox ו-OpenStack.") },
  { term: "Live migration", track: "foundations", lesson: "virtualization-deep",
    def: t("Moving a running VM between hosts without a reboot (KVM, vMotion): pre-copy RAM, resend dirty pages until the rest fits a ~100-300 ms pause, then resume on the target. Needs shared storage or a storage copy.", "העברה של VM רצה בין hosts בלי reboot (KVM, vMotion): העתקה מוקדמת של ה-RAM, שליחה חוזרת של דפים מלוכלכים עד שהשארית נכנסת בעצירה של בערך 100-300 ms, ואז המשך ביעד. צריך storage משותף או העתקת storage.") },
  { term: "Memory ballooning", track: "foundations", lesson: "virtualization-deep",
    def: t("A driver inside the guest (virtio-balloon, VMware vmmemctl) allocates memory on the hypervisor's request and hands those pages back to the host, enabling memory overcommit at the cost of guest swapping or OOM.", "דרייבר בתוך ה-guest (virtio-balloon, vmmemctl של VMware) מקצה זיכרון לפי בקשת ה-hypervisor ומחזיר את הדפים ל-host, וכך מאפשר memory overcommit במחיר של swap או OOM בתוך ה-guest.") },
  { term: "Ceph", track: "foundations", lesson: "distributed-storage-ceph",
    def: t("Open-source distributed storage on commodity servers: RADOS objects placed by CRUSH across OSDs (replicated or erasure-coded), exposed as block (RBD), file (CephFS) and S3 (RGW). Runs on Kubernetes via Rook.", "אחסון מבוזר בקוד פתוח על שרתים רגילים: אובייקטים של RADOS ש-CRUSH ממקם על פני OSDs (replication או erasure coding), נחשפים כ-block (RBD), file (CephFS) ו-S3 (RGW). רץ על Kubernetes דרך Rook.") },
  { term: "iSCSI", track: "foundations", lesson: "distributed-storage-ceph",
    def: t("SCSI block commands over TCP (port 3260): an initiator logs in to a target and sees its LUNs as local disks. Name format IQN; secure with CHAP + ACLs; always pair with multipath.", "פקודות block של SCSI מעל TCP (פורט 3260): initiator מתחבר ל-target ורואה את ה-LUNs שלו כדיסקים מקומיים. פורמט שמות IQN; מאבטחים עם CHAP ו-ACLs; תמיד בשילוב עם multipath.") },
  { term: "Erasure coding", track: "foundations", lesson: "distributed-storage-ceph",
    def: t("Splitting data into k data chunks + m parity chunks so any m can be lost: k=4,m=2 costs 1.5x raw vs 3x for triple replication, but uses more CPU and has slower small writes. Used in Ceph, MinIO, S3.", "חלוקת נתונים ל-k chunks של נתונים ועוד m chunks של parity, כך שאפשר לאבד כל m מהם: k=4,m=2 עולה 1.5x מהגולמי לעומת 3x ב-replication משולש, אבל דורש יותר CPU והכתיבות הקטנות איטיות יותר. בשימוש ב-Ceph, MinIO ו-S3.") },
  { term: "Ansible", track: "cloud", lesson: "ansible-hands-on",
    def: t("Agentless configuration management: pushes idempotent modules over SSH (WinRM for Windows) to hosts listed in an inventory, driven by YAML playbooks and roles. No state file; the hosts are the state.", "Configuration management בלי agent: דוחף מודולים idempotent מעל SSH (WinRM ל-Windows) ל-hosts שמופיעים ב-inventory, לפי playbooks ו-roles ב-YAML. אין state file; ה-hosts הם ה-state.") },
  { term: "Playbook", track: "cloud", lesson: "ansible-hands-on",
    def: t("An Ansible YAML file of plays; each play maps a host pattern to ordered tasks (module calls) plus handlers, with options like become, serial and max_fail_percentage.", "קובץ YAML של Ansible שמכיל plays; כל play ממפה תבנית של hosts ל-tasks מסודרים (קריאות למודולים) ול-handlers, עם אפשרויות כמו become, serial ו-max_fail_percentage.") },
  { term: "Ansible Vault", track: "cloud", lesson: "ansible-hands-on",
    def: t("Built-in AES-256 encryption for Ansible files or single variables (ansible-vault create/encrypt_string), decrypted at run time with a password file, prompt or vault ID.", "הצפנת AES-256 מובנית לקבצים או למשתנים בודדים של Ansible (ansible-vault create/encrypt_string), שמפוענחת בזמן ריצה עם קובץ סיסמה, prompt או vault ID.") }
);

// ======================= SCENARIO =======================
INFRA.scenarios.push({
  id: "ceph-osd-nearfull",
  icon: "🗄️",
  title: t("Ceph Nearfull After an OSD Failure", "Ceph ב-nearfull אחרי נפילת OSD"),
  start: "s1",
  steps: {
    s1: {
      text: t(
        "07:40. Overnight, osd.16 on node3 died (disk failure). Ten minutes later Ceph marked it out and started backfilling its data onto the remaining OSDs. Now the alert channel shows HEALTH_WARN with nearfull and backfillfull OSDs. This cluster backs the RBD disks of ~300 production VMs. What's your first move?",
        "07:40. בלילה osd.16 על node3 מת (כשל דיסק). עשר דקות אחר כך Ceph סימן אותו out והתחיל לעשות backfill לנתונים שלו על שאר ה-OSDs. עכשיו בערוץ ה-alerts יש HEALTH_WARN עם OSDs במצב nearfull ו-backfillfull. ה-cluster הזה מחזיק את דיסקי ה-RBD של בערך 300 VMs בפרודקשן. מה הצעד הראשון שלך?"
      ),
      data: `$ ceph -s
  cluster:
    health: HEALTH_WARN
            3 nearfull osd(s)
            1 backfillfull osd(s)
            Low space hindering backfill (add storage if this doesn't resolve itself): 9 pgs backfill_toofull
            Degraded data redundancy: 61210/3412233 objects degraded (1.794%), 22 pgs degraded
  services:
    osd: 24 osds: 23 up (since 7h), 23 in (since 7h)
  data:
    usage:   34.6 TiB used, 7.2 TiB / 41.8 TiB avail
    pgs:     22 active+undersized+degraded+remapped+backfill_wait
             9  active+undersized+degraded+remapped+backfill_toofull`,
      choices: [
        { label: t("Look at the per-OSD distribution with ceph osd df tree before changing anything.", "להסתכל על הפיזור לכל OSD עם ceph osd df tree לפני שמשנים משהו."), next: "s2", score: 10,
          feedback: t("Right. Full ratios are enforced per OSD; you need to know which OSD is closest to 95% and why.", "נכון. ה-full ratios נאכפים לכל OSD; אתה צריך לדעת איזה OSD הכי קרוב ל-95% ולמה.") },
        { label: t("Raise the full ratio to 0.99 right away so writes can never block.", "להעלות מיד את ה-full ratio ל-0.99 כדי שכתיבות אף פעם לא ייחסמו."), next: "s2", score: 0,
          feedback: t("Dangerous. The ratios are the margin that keeps BlueStore from running out of space, which can crash OSDs and make them hard to start again. Raising full to 0.99 removes the guard rail instead of fixing the problem.", "מסוכן. ה-ratios הם המרווח ששומר על BlueStore מלהישאר בלי מקום, מה שיכול להפיל OSDs ולהקשות מאוד על העלאה שלהם מחדש. להעלות את full ל-0.99 מוריד את מעקה הבטיחות במקום לתקן את הבעיה.") },
        { label: t("Restart all OSDs on all nodes to clear the stuck PGs.", "לעשות restart לכל ה-OSDs בכל ה-nodes כדי לשחרר את ה-PGs התקועים."), next: "lose", score: 0,
          feedback: t("Restarting every OSD at once makes all PGs re-peer, adds more degraded PGs, and fixes nothing about capacity.", "Restart לכל ה-OSDs בבת אחת גורם לכל ה-PGs לעשות peering מחדש, מוסיף עוד PGs במצב degraded, ולא פותר שום דבר בקיבולת.") }
      ]
    },
    s2: {
      text: t(
        "The distribution is uneven: most OSDs sit at 76-84%, but osd.14 is at 91.2% (backfillfull) and climbing. Backfill keeps targeting it. Client IO still works, but at this rate osd.14 crosses 95% in roughly two hours and every pool it serves stops accepting writes.",
        "הפיזור לא אחיד: רוב ה-OSDs יושבים על 76-84%, אבל osd.14 על 91.2% (backfillfull) ועולה. ה-backfill ממשיך לכוון אליו. ה-IO של ה-clients עדיין עובד, אבל בקצב הזה osd.14 יעבור את ה-95% בעוד בערך שעתיים, וכל pool שהוא משרת יפסיק לקבל כתיבות."
      ),
      data: `$ ceph osd df tree | sort -k17 -n | tail -5     # (columns trimmed)
ID  CLASS  WEIGHT   REWEIGHT  SIZE     USE      AVAIL    %USE   VAR   PGS  STATUS
 9  ssd    1.81940  1.00000   1.8 TiB  1.5 TiB  290 GiB  84.4   1.02  133  up
21  ssd    1.81940  1.00000   1.8 TiB  1.5 TiB  282 GiB  84.9   1.03  135  up
14  ssd    1.81940  1.00000   1.8 TiB  1.7 TiB  164 GiB  91.2   1.10  146  up
$ ceph balancer status
{ "active": false, "mode": "none" }`,
      choices: [
        { label: t("Turn on the upmap balancer and lower osd.14's reweight a little (e.g. 0.90) to move PGs off it.", "להפעיל את ה-upmap balancer ולהוריד קצת את ה-reweight של osd.14 (למשל ל-0.90) כדי להזיז ממנו PGs."), next: "s3", score: 10,
          feedback: t("Good. The balancer was off — that's why one OSD carries 146 PGs. Small, gradual reweights move data away from the hottest OSD without a huge reshuffle.", "טוב. ה-balancer היה כבוי — בגלל זה OSD אחד נושא 146 PGs. Reweights קטנים והדרגתיים מזיזים נתונים מה-OSD הכי חם בלי ערבוב ענק.") },
        { label: t("Mark osd.14 out so nothing more lands on it.", "לסמן את osd.14 כ-out כדי ששום דבר נוסף לא ינחת עליו."), next: "s3", score: 2,
          feedback: t("This pushes all 1.7 TiB of osd.14 onto OSDs that are already at 84%: you'll create several new backfillfull OSDs. Out is for failed disks, not for balancing.", "זה דוחף את כל ה-1.7 TiB של osd.14 ל-OSDs שכבר על 84%: תיצור כמה OSDs חדשים במצב backfillfull. Out זה לדיסקים שנכשלו, לא לאיזון.") },
        { label: t("Start deleting the biggest RBD images you can find to free space fast.", "להתחיל למחוק את ה-images הכי גדולים של RBD שאתה מוצא כדי לפנות מקום מהר."), next: "lose", score: 0,
          feedback: t("Deleting production data without owners' approval is how an incident becomes a career event. And freeing space doesn't help if osd.14 stays the hot spot.", "למחוק נתוני פרודקשן בלי אישור של הבעלים זה בדיוק איך אירוע הופך לאירוע קריירה. וגם פינוי מקום לא עוזר אם osd.14 נשאר ה-hot spot.") }
      ]
    },
    s3: {
      text: t(
        "osd.14 drops to 86% and backfill_toofull clears. But the real problem remains: raw usage is ~83% across the cluster, and the 9 recovering PGs still need about 1.6 TiB of free space. A replacement disk arrives tomorrow; there's also a spare server (node5, 6 × 1.92 TB SSD) racked for next quarter. The storage owner confirms a 'tmp-migration' pool with 1.1 TiB of week-old RBD snapshots can go.",
        "osd.14 יורד ל-86% וה-backfill_toofull נעלם. אבל הבעיה האמיתית נשארת: השימוש הגולמי הוא בערך 83% בכל ה-cluster, ול-9 ה-PGs שמתאוששים עדיין צריך בערך 1.6 TiB פנויים. דיסק חלופי מגיע מחר; יש גם שרת ספייר (node5, 6 × 1.92 TB SSD) שכבר בארון בשביל הרבעון הבא. הבעלים של האחסון מאשר שאפשר למחוק pool בשם 'tmp-migration' עם 1.1 TiB של snapshots של RBD בני שבוע."
      ),
      data: `$ ceph df
--- RAW STORAGE ---
CLASS  SIZE     AVAIL    USED     RAW USED  %RAW USED
ssd    41.8 TiB  7.1 TiB  34.7 TiB  34.7 TiB   83.0
--- POOLS ---
POOL           ID  PGS  STORED   OBJECTS  USED     %USED  MAX AVAIL
rbd-prod        2  512  10.4 TiB   2.7M   31.2 TiB  88.1   1.4 TiB
tmp-migration   5   64  1.1 TiB   290k    3.3 TiB  70.2   1.4 TiB`,
      choices: [
        { label: t("Do both: delete the approved snapshots now, then add node5's OSDs gradually (start at low CRUSH weight and ramp up).", "לעשות את שניהם: למחוק עכשיו את ה-snapshots שאושרו, ואז להוסיף את ה-OSDs של node5 בהדרגה (להתחיל ב-CRUSH weight נמוך ולהעלות)."), next: "s4", score: 10,
          feedback: t("Best combo. Deleting 1.1 TiB stored frees ~3.3 TiB raw (3x) immediately, and node5 adds ~10.5 TiB raw so you're no longer one failure away from full.", "השילוב הכי טוב. מחיקה של 1.1 TiB stored משחררת מיד בערך 3.3 TiB גולמי (3x), ו-node5 מוסיף בערך 10.5 TiB גולמי, כך שאתה כבר לא במרחק כשל אחד מ-full.") },
        { label: t("Just wait for tomorrow's replacement disk.", "פשוט לחכות לדיסק החלופי של מחר."), next: "s4", score: 3,
          feedback: t("One 1.8 TiB disk barely covers what the failed OSD held; at 83% raw you'd still be one more failure away from blocked writes. You got lucky this time.", "דיסק אחד של 1.8 TiB בקושי מכסה את מה שה-OSD שנכשל החזיק; ב-83% גולמי עדיין היית במרחק כשל אחד מכתיבות חסומות. הפעם היה לך מזל.") },
        { label: t("Set the pool's size to 2 to instantly free a third of the space.", "לשנות את ה-size של ה-pool ל-2 כדי לפנות מיד שליש מהמקום."), next: "lose", score: 0,
          feedback: t("size=2 (with min_size forced to 1 to stay writable) means a single disk failure during recovery can lose acknowledged writes. You'd trade a capacity problem for a data-loss risk on 300 VMs.", "size=2 (עם min_size שנאלץ לרדת ל-1 כדי להמשיך לכתוב) אומר שכשל של דיסק אחד בזמן התאוששות יכול לאבד כתיבות שכבר אושרו. היית מחליף בעיית קיבולת בסיכון לאובדן נתונים של 300 VMs.") }
      ]
    },
    s4: {
      text: t(
        "node5's OSDs are in and backfill is moving data onto them. Then the app team pings you: database VMs' disk latency jumped from ~4 ms to ~70 ms p99, and a checkout service is timing out. Recovery is competing with client IO.",
        "ה-OSDs של node5 בפנים וה-backfill מזיז אליהם נתונים. ואז צוות האפליקציה פונה אליך: ה-latency של הדיסקים ב-VMs של מסדי הנתונים קפץ מבערך 4 ms לבערך 70 ms ב-p99, ושירות checkout נכנס ל-timeouts. ההתאוששות מתחרה ב-IO של ה-clients."
      ),
      data: `$ ceph -s | sed -n '/io:/,$p'
  io:
    client:   95 MiB/s rd, 40 MiB/s wr, 1.4k op/s rd, 0.9k op/s wr
    recovery: 1.9 GiB/s, 520 objects/s
$ ceph config get osd osd_mclock_profile
high_recovery_ops`,
      choices: [
        { label: t("Switch mClock to high_client_ops during business hours and back to high_recovery_ops tonight.", "להעביר את mClock ל-high_client_ops בשעות העבודה ולהחזיר ל-high_recovery_ops בלילה."), next: "s5", score: 10,
          feedback: t("Exactly. Capacity is safe now; recovery can run slower by day. Client latency returns to normal while redundancy still heals.", "בדיוק. הקיבולת כבר בטוחה; ההתאוששות יכולה לרוץ לאט יותר ביום. ה-latency של ה-clients חוזר לנורמה וה-redundancy ממשיך להשתקם.") },
        { label: t("Set nobackfill and norecover and leave them until the weekend.", "להגדיר nobackfill ו-norecover ולהשאיר אותם עד סוף השבוע."), next: "s5", score: 3,
          feedback: t("Latency recovers, but 22 PGs stay degraded for days — one more disk failure and some PGs drop below min_size and stop serving IO. Throttle, don't freeze.", "ה-latency מתאושש, אבל 22 PGs נשארים degraded במשך ימים — עוד כשל דיסק אחד וחלק מה-PGs יורדים מתחת ל-min_size ומפסיקים לשרת IO. מאטים, לא מקפיאים.") },
        { label: t("Ignore it; recovery will finish eventually.", "להתעלם; ההתאוששות תסתיים מתישהו."), next: "lose", score: 0,
          feedback: t("Checkout timing out for hours is a customer-facing outage you could have fixed with one config command.", "Checkout עם timeouts במשך שעות זה outage מול לקוחות שיכולת לתקן עם פקודת config אחת.") }
      ]
    },
    s5: {
      text: t(
        "By the next morning: HEALTH_OK, all PGs active+clean, raw usage 64% with node5 included. Time for the postmortem action items. Which set do you push for?",
        "בבוקר שלמחרת: HEALTH_OK, כל ה-PGs ב-active+clean, ושימוש גולמי של 64% כולל node5. הגיע הזמן ל-action items של ה-postmortem. על איזה סט אתה דוחף?"
      ),
      data: `$ ceph health
HEALTH_OK
$ ceph osd df | tail -2
                       TOTAL  52.3 TiB  33.6 TiB  18.7 TiB  64.2%
MIN/MAX VAR: 0.94/1.05  STDDEV: 1.91`,
      choices: [
        { label: t("Keep the balancer on (upmap), alert at 75% raw and on max OSD %USE > 80%, capacity rule 'stay below nearfull after losing one host', and a disk-replacement SLA.", "להשאיר את ה-balancer פעיל (upmap), alert ב-75% גולמי וכש-%USE המקסימלי של OSD עובר 80%, כלל קיבולת 'להישאר מתחת ל-nearfull אחרי אובדן host', ו-SLA להחלפת דיסקים."), next: "win", score: 10,
          feedback: t("These address the real causes: no balancing, alerting too late, and no failure headroom in capacity planning.", "אלה מטפלים בסיבות האמיתיות: אין איזון, alerting מאוחר מדי, ואין מרווח לכשל בתכנון הקיבולת.") },
        { label: t("Raise nearfull to 0.92 so it doesn't page so early next time.", "להעלות את nearfull ל-0.92 כדי שבפעם הבאה זה לא יקפיץ כל כך מוקדם."), next: "lose", score: 0,
          feedback: t("That deletes your warning time. Next failure you'll find out at backfillfull, with no room left to recover.", "זה מוחק לך את זמן ההתרעה. בכשל הבא תגלה את זה ב-backfillfull, בלי מקום להתאושש.") }
      ]
    },
    win: {
      text: t(
        "Incident closed with no blocked writes and no data loss. You diagnosed per-OSD imbalance instead of trusting the cluster average, freed space safely with owner approval, added capacity gradually, protected client latency during recovery, and fixed the alerting and capacity rules that let it get this close.",
        "האירוע נסגר בלי כתיבות חסומות ובלי אובדן נתונים. אבחנת חוסר איזון ברמת ה-OSD במקום לסמוך על הממוצע של ה-cluster, פינית מקום בבטחה עם אישור הבעלים, הוספת קיבולת בהדרגה, הגנת על ה-latency של ה-clients בזמן ההתאוששות, ותיקנת את ה-alerting ואת כללי הקיבולת שאפשרו להגיע כל כך קרוב."
      ),
      end: "win"
    },
    lose: {
      text: t(
        "osd.14 crossed 95%, the cluster flagged pools full, and 300 VMs froze on writes — databases crashed, filesystems went read-only. Recovery took a long night of emergency ratio changes and deletions. Lesson: in Ceph, capacity is per-OSD, the ratios are guard rails not obstacles, and you fix imbalance and add capacity before it's urgent.",
        "osd.14 עבר את ה-95%, ה-cluster סימן pools כמלאים, ו-300 VMs קפאו על כתיבות — מסדי נתונים קרסו, filesystems עברו ל-read-only. ההתאוששות לקחה לילה ארוך של שינויי ratio ומחיקות בחירום. הלקח: ב-Ceph הקיבולת נמדדת לכל OSD, ה-ratios הם מעקות בטיחות ולא מכשולים, ואת חוסר האיזון ואת הקיבולת מתקנים לפני שזה דחוף."
      ),
      end: "lose"
    }
  },
  lessons: ["distributed-storage-ceph", "raid-levels-deep", "virtualization-deep"]
});
})();
