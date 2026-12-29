window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Track: cloud — IaC and CI/CD compared side by side (Terraform, Bicep,
   Pulumi, AWS CDK), Terraform production workflow, CI/CD to EKS with
   GitOps, and AWS vs Azure vs GCP service choices.
   Lessons: iac-side-by-side, terraform-production-workflow,
            cicd-aws-eks-pipeline, cloud-big3-services-compare
   ========================================================================= */

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "iac-side-by-side",
  track: "cloud",
  order: 64,
  icon: "🧱",
  level: 2,
  minutes: 16,
  title: { en: "Same Infra, Four Tools: Terraform vs Bicep vs Pulumi vs CDK/CDKTF", he: "אותה תשתית, ארבעה כלים: Terraform מול Bicep מול Pulumi מול CDK/CDKTF" },
  tldr: {
    en: "Write one small stack (network + bucket + managed Kubernetes + a workload identity that may read the bucket) four times and the real differences jump out: where the truth lives (state file, ARM, Pulumi backend, CloudFormation stack), how honest the preview is, how you reuse and test, and how each tool handles drift, secrets and import. CDKTF was deprecated and archived on 10 December 2025, so it is a migration topic, not a choice.",
    he: "תכתוב stack קטן אחד (רשת + bucket + Kubernetes מנוהל + workload identity שמורשה לקרוא מה-bucket) ארבע פעמים, וההבדלים האמיתיים קופצים מיד: איפה האמת נשמרת (קובץ state, ARM, backend של Pulumi, stack של CloudFormation), כמה ה-preview אמין, איך עושים reuse ובדיקות, ואיך כל כלי מתמודד עם drift, סודות ו-import. CDKTF סומן deprecated ועבר ל-archive ב-10 בדצמבר 2025, אז הוא נושא של מיגרציה ולא אופציה."
  },
  intro: {
    en: `<p>The company is starting a new platform, and the first meeting is about tools. An Azure engineer says Bicep is all you need. A backend developer wants to write infrastructure in TypeScript, like the rest of the code. Someone from the platform team has ten years of Terraform and one good story about each of the others. Everyone is right about something, and after an hour nothing is decided.</p>
<p>The way out is to stop comparing slogans and build the same thing in each tool. That's what this lesson does with one small stack. Then we compare what you can't see in the syntax: where the tool remembers what it built, how much you can trust its preview, and what happens when a deploy fails halfway. By the end you'll be able to choose one and defend it.</p>`,
    he: `<p>החברה מתחילה פלטפורמה חדשה, והישיבה הראשונה היא על כלים. מהנדס Azure אומר ש-Bicep מספיק לכל דבר. מפתח backend רוצה לכתוב תשתית ב-TypeScript, כמו שאר הקוד. מישהו מצוות הפלטפורמה מגיע עם עשר שנות Terraform וסיפור טוב אחד על כל אחד מהאחרים. כולם צודקים במשהו, ואחרי שעה לא הוחלט כלום.</p>
<p>הדרך החוצה היא להפסיק להשוות סיסמאות ולבנות את אותו דבר בכל כלי. זה מה שנעשה בשיעור הזה, עם stack קטן אחד. אחר כך נשווה את מה שלא רואים ב-syntax: איפה הכלי זוכר מה הוא בנה, כמה אפשר לסמוך על ה-preview שלו, ומה קורה כש-deploy נכשל באמצע. בסוף תוכל לבחור אחד ולהגן על הבחירה.</p>`
  },
  analogy: {
    en: "Four contractors build the same house from the same plan. The Terraform contractor keeps his own notebook of what he built (lose it and he forgets the house is his). The Bicep contractor never keeps notes: he asks the city registry (ARM) every time. The Pulumi contractor keeps the notebook too, but writes the plan in a real programming language. The CDK contractor hands everything to the city's own building department (CloudFormation), which builds it and rolls back on its own if a wall fails.",
    he: "ארבעה קבלנים בונים את אותו בית מאותה תוכנית. הקבלן של Terraform מחזיק מחברת משלו עם כל מה שבנה (אם הוא מאבד אותה, הוא שוכח שהבית שלו). הקבלן של Bicep לא רושם כלום: הוא שואל את רשם העירייה (ARM) בכל פעם מחדש. הקבלן של Pulumi מחזיק מחברת גם כן, אבל כותב את התוכנית בשפת תכנות אמיתית. והקבלן של CDK מעביר הכל למחלקת הבנייה של העירייה (CloudFormation), שבונה בעצמה ועושה rollback לבד אם קיר נופל."
  },
  sections: [
    {
      h: { en: "One small stack, first in Terraform (AWS)", he: "stack קטן אחד, קודם ב-Terraform (AWS)" },
      body: {
        en: `<p>The stack has four parts: a private network across 3 AZs, an object-storage bucket, a managed Kubernetes cluster, and an identity for the <code>shop/web</code> ServiceAccount that may <em>only read</em> the bucket. The last part is where the tools differ most. On AWS it's an IAM role plus an EKS Pod Identity association. On Azure it's a managed identity, a federated credential and a role assignment.</p>
<p>Here it is in Terraform. The network and the cluster are one <code>module</code> block each, while the identity takes the whole second half:</p>
<pre>terraform {
  required_version = "&gt;= 1.11"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~&gt; 6.0"
  name    = "shop-\${var.env}"
  cidr    = "10.20.0.0/16"
  azs             = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
  private_subnets = ["10.20.0.0/19", "10.20.32.0/19", "10.20.64.0/19"]
  public_subnets  = ["10.20.96.0/22", "10.20.100.0/22", "10.20.104.0/22"]
  enable_nat_gateway = true
  single_nat_gateway = var.env != "prod"   # one NAT per AZ in prod
}

resource "aws_s3_bucket" "assets" {
  bucket = "shop-assets-\${var.env}"     # new buckets block public access by default
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~&gt; 21.0"                   # v21 renamed cluster_name/cluster_version
  name               = "shop-\${var.env}"
  kubernetes_version = "1.34"
  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets
  enable_cluster_creator_admin_permissions = true
  eks_managed_node_groups = {
    default = { instance_types = ["m7i.large"], min_size = 2, max_size = 5, desired_size = 2 }
  }
}

resource "aws_eks_addon" "pod_identity" {
  cluster_name = module.eks.cluster_name
  addon_name   = "eks-pod-identity-agent"
}

resource "aws_iam_role" "web" {
  name = "shop-web-\${var.env}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "pods.eks.amazonaws.com" }
      Action    = ["sts:AssumeRole", "sts:TagSession"]
    }]
  })
}

resource "aws_iam_role_policy" "read_assets" {
  role = aws_iam_role.web.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:GetObject", "s3:ListBucket"]
      Resource = [aws_s3_bucket.assets.arn, "\${aws_s3_bucket.assets.arn}/*"]
    }]
  })
}

resource "aws_eks_pod_identity_association" "web" {
  cluster_name    = module.eks.cluster_name
  namespace       = "shop"
  service_account = "web"
  role_arn        = aws_iam_role.web.arn
}</pre>
<p>Nobody told Terraform what to create first. It read references such as <code>module.eks.cluster_name</code> and built a dependency graph from them. Community modules hide about 60 resources behind 10 inputs, and <code>for_each</code> and <code>count</code> take the place of loops.</p>
<p>HCL has limits too. There are no functions that you can unit-test and no classes, and a new major version of a module is an API you have to read again: v21 of the EKS module renamed its inputs, as the comment says.</p>
<p>Terraform writes down everything it created in a state file. The next tool doesn't.</p>`,
        he: `<p>ב-stack יש ארבעה חלקים: רשת פרטית על 3 AZs, bucket של object storage, cluster של Kubernetes מנוהל, ו-identity ל-ServiceAccount בשם <code>shop/web</code> שמורשה <em>רק לקרוא</em> מה-bucket. בחלק האחרון הכלים הכי שונים זה מזה. ב-AWS הוא IAM role ועוד association של EKS Pod Identity. ב-Azure הוא managed identity, federated credential ו-role assignment.</p>
<p>ככה זה נראה ב-Terraform. הרשת וה-cluster הם בלוק <code>module</code> אחד כל אחד, וה-identity תופס את כל החצי השני:</p>
<pre>terraform {
  required_version = "&gt;= 1.11"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~&gt; 6.0"
  name    = "shop-\${var.env}"
  cidr    = "10.20.0.0/16"
  azs             = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
  private_subnets = ["10.20.0.0/19", "10.20.32.0/19", "10.20.64.0/19"]
  public_subnets  = ["10.20.96.0/22", "10.20.100.0/22", "10.20.104.0/22"]
  enable_nat_gateway = true
  single_nat_gateway = var.env != "prod"   # one NAT per AZ in prod
}

resource "aws_s3_bucket" "assets" {
  bucket = "shop-assets-\${var.env}"     # new buckets block public access by default
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~&gt; 21.0"                   # v21 renamed cluster_name/cluster_version
  name               = "shop-\${var.env}"
  kubernetes_version = "1.34"
  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets
  enable_cluster_creator_admin_permissions = true
  eks_managed_node_groups = {
    default = { instance_types = ["m7i.large"], min_size = 2, max_size = 5, desired_size = 2 }
  }
}

resource "aws_eks_addon" "pod_identity" {
  cluster_name = module.eks.cluster_name
  addon_name   = "eks-pod-identity-agent"
}

resource "aws_iam_role" "web" {
  name = "shop-web-\${var.env}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "pods.eks.amazonaws.com" }
      Action    = ["sts:AssumeRole", "sts:TagSession"]
    }]
  })
}

resource "aws_iam_role_policy" "read_assets" {
  role = aws_iam_role.web.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:GetObject", "s3:ListBucket"]
      Resource = [aws_s3_bucket.assets.arn, "\${aws_s3_bucket.assets.arn}/*"]
    }]
  })
}

resource "aws_eks_pod_identity_association" "web" {
  cluster_name    = module.eks.cluster_name
  namespace       = "shop"
  service_account = "web"
  role_arn        = aws_iam_role.web.arn
}</pre>
<p>אף אחד לא אמר ל-Terraform מה ליצור קודם. הוא קרא הפניות כמו <code>module.eks.cluster_name</code> ובנה מהן גרף תלויות. module-ים של הקהילה מסתירים כ-60 משאבים מאחורי 10 inputs, ו-<code>for_each</code> ו-<code>count</code> באים במקום לולאות.</p>
<p>יש ל-HCL גם גבולות. אין פונקציות שאפשר לכתוב להן unit tests, אין מחלקות, ו-major version חדש של module הוא API שצריך לקרוא מחדש: גרסה v21 של ה-module של EKS שינתה שמות של inputs, כמו שכתוב בהערה.</p>
<p>את כל מה שהוא יצר Terraform רושם בקובץ state. הכלי הבא לא רושם כלום.</p>`
      }
    },
    {
      h: { en: "Bicep (Azure): no state file, ask ARM", he: "Bicep (Azure): בלי קובץ state, שואלים את ARM" },
      body: {
        en: `<p>Bicep compiles to templates for ARM, the Azure API that creates every resource. ARM already knows what exists, so Bicep keeps no list of its own. The same stack, with the identity again at the end, in the last three resources:</p>
<pre>param location string = resourceGroup().location
param env string = 'dev'

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-shop-\${env}'
  location: location
  properties: {
    addressSpace: { addressPrefixes: [ '10.20.0.0/16' ] }
    subnets: [ { name: 'snet-aks', properties: { addressPrefix: '10.20.0.0/19' } } ]
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stshop\${env}\${uniqueString(resourceGroup().id)}'   // 3-24 chars, global
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { allowBlobPublicAccess: false, minimumTlsVersion: 'TLS1_2' }
}

resource aks 'Microsoft.ContainerService/managedClusters@2024-09-01' = {
  name: 'aks-shop-\${env}'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    dnsPrefix: 'shop-\${env}'
    oidcIssuerProfile: { enabled: true }
    securityProfile: { workloadIdentity: { enabled: true } }
    networkProfile: { networkPlugin: 'azure', networkPluginMode: 'overlay', podCidr: '192.168.0.0/16' }
    agentPoolProfiles: [ {
      name: 'system'
      mode: 'System'
      count: 2
      vmSize: 'Standard_D4s_v5'
      vnetSubnetID: '\${vnet.id}/subnets/snet-aks'
    } ]
  }
}

resource webId 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-shop-web-\${env}'
  location: location
}

resource fic 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: webId
  name: 'shop-web'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:shop:web'
    audiences: [ 'api://AzureADTokenExchange' ]
  }
}

var blobDataReader = '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1'   // Storage Blob Data Reader

resource ra 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(sa.id, webId.id, blobDataReader)    // deterministic = idempotent
  scope: sa
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobDataReader)
    principalId: webId.properties.principalId
    principalType: 'ServicePrincipal'
  }
}</pre>
<p>Three details here exist only in Bicep. The name of a role assignment must be a GUID, so you build a fixed one with <code>guid()</code>. A random one would try to create a second identical assignment on the next run, and fail with <code>RoleAssignmentExists</code>. Every resource pins an API version (<code>@2024-09-01</code>), and there is a linter rule, off by default, that warns when it's older than two years. And a deployment is an idempotent PUT per resource, which means "make these resources look like this".</p>
<p>What about a resource that you <em>removed</em> from the file? It isn't mentioned, so nothing happens to it.</p>
<blockquote>⚠️ Production tip: this is the default mode, <strong>Incremental</strong>. A resource deleted from the Bicep file stays in Azure and quietly costs money. Complete mode deletes extras, but only at resource-group scope, and it's dangerous. The modern answer is <strong>deployment stacks</strong>: <code>az stack group create ... --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</code>. A stack tracks its set of resources and can block edits in the portal, so it prevents drift instead of detecting it.</blockquote>
<p>Both files so far are written in a language made for infrastructure. The developer in our meeting wanted TypeScript.</p>`,
        he: `<p>קובץ Bicep מתקמפל ל-templates של ARM, ה-API של Azure שיוצר כל משאב. ARM כבר יודע מה קיים, ולכן Bicep לא מחזיק רשימה משלו. הנה אותו stack, ושוב ה-identity בסוף, בשלושת המשאבים האחרונים:</p>
<pre>param location string = resourceGroup().location
param env string = 'dev'

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-shop-\${env}'
  location: location
  properties: {
    addressSpace: { addressPrefixes: [ '10.20.0.0/16' ] }
    subnets: [ { name: 'snet-aks', properties: { addressPrefix: '10.20.0.0/19' } } ]
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stshop\${env}\${uniqueString(resourceGroup().id)}'   // 3-24 chars, global
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { allowBlobPublicAccess: false, minimumTlsVersion: 'TLS1_2' }
}

resource aks 'Microsoft.ContainerService/managedClusters@2024-09-01' = {
  name: 'aks-shop-\${env}'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    dnsPrefix: 'shop-\${env}'
    oidcIssuerProfile: { enabled: true }
    securityProfile: { workloadIdentity: { enabled: true } }
    networkProfile: { networkPlugin: 'azure', networkPluginMode: 'overlay', podCidr: '192.168.0.0/16' }
    agentPoolProfiles: [ {
      name: 'system'
      mode: 'System'
      count: 2
      vmSize: 'Standard_D4s_v5'
      vnetSubnetID: '\${vnet.id}/subnets/snet-aks'
    } ]
  }
}

resource webId 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-shop-web-\${env}'
  location: location
}

resource fic 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: webId
  name: 'shop-web'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:shop:web'
    audiences: [ 'api://AzureADTokenExchange' ]
  }
}

var blobDataReader = '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1'   // Storage Blob Data Reader

resource ra 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(sa.id, webId.id, blobDataReader)    // deterministic = idempotent
  scope: sa
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobDataReader)
    principalId: webId.properties.principalId
    principalType: 'ServicePrincipal'
  }
}</pre>
<p>שלושה פרטים כאן קיימים רק ב-Bicep. השם של role assignment חייב להיות GUID, ולכן בונים אחד קבוע עם <code>guid()</code>. GUID אקראי היה מנסה ליצור בהרצה הבאה assignment זהה שני, ונכשל עם <code>RoleAssignmentExists</code>. כל משאב נועל API version (<code>@2024-09-01</code>), ויש ב-linter כלל, כבוי כברירת מחדל, שמזהיר כשהוא ישן מכשנתיים. ו-deployment הוא PUT אידמפוטנטי לכל משאב, כלומר "תגרום למשאבים האלה להיראות ככה".</p>
<p>ומה עם משאב ש<em>הסרת</em> מהקובץ? הוא לא מוזכר, ולכן לא קורה לו כלום.</p>
<blockquote>⚠️ טיפ לפרודקשן: זה המצב הרגיל, <strong>Incremental</strong>. משאב שנמחק מקובץ ה-Bicep נשאר ב-Azure ועולה כסף בשקט. מצב Complete מוחק את העודפים, אבל רק ב-scope של resource group, והוא מסוכן. התשובה המודרנית היא <strong>deployment stacks</strong>: <code>az stack group create ... --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</code>. ה-stack עוקב אחרי המשאבים שלו ויכול לחסום עריכות ב-portal, כלומר הוא מונע drift ולא רק מזהה אותו.</blockquote>
<p>שני הקבצים עד כאן כתובים בשפה שנוצרה לתשתיות. המפתח בישיבה שלנו רצה TypeScript.</p>`
      }
    },
    {
      h: { en: "Infrastructure in TypeScript: Pulumi, AWS CDK, and the end of CDKTF", he: "תשתית ב-TypeScript: Pulumi, AWS CDK, והסוף של CDKTF" },
      body: {
        en: `<p>There are two tools for that, and they work very differently underneath. <strong>Pulumi</strong> calls the cloud APIs itself, for most AWS resources through providers derived from Terraform's, and keeps its own state. Look at the ordinary <code>env === "prod"</code>, and then at <code>assets.arn.apply</code>:</p>
<pre>import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import * as awsx from "@pulumi/awsx";
import * as eks from "@pulumi/eks";

const env = pulumi.getStack();                      // stack = dev | prod
const vpc = new awsx.ec2.Vpc("shop", {
  cidrBlock: "10.20.0.0/16",
  numberOfAvailabilityZones: 3,
  natGateways: { strategy: env === "prod" ? "OnePerAz" : "Single" },
});
const assets = new aws.s3.Bucket("assets", { forceDestroy: env !== "prod" });

const cluster = new eks.Cluster("shop", {
  vpcId: vpc.vpcId,
  privateSubnetIds: vpc.privateSubnetIds,
  publicSubnetIds: vpc.publicSubnetIds,
  instanceType: "m7i.large",
  desiredCapacity: 2, minSize: 2, maxSize: 5,
  authenticationMode: eks.AuthenticationMode.Api,
});
new aws.eks.Addon("pod-identity", { clusterName: cluster.eksCluster.name, addonName: "eks-pod-identity-agent" });

const role = new aws.iam.Role("web", {
  assumeRolePolicy: JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow",
    Principal: { Service: "pods.eks.amazonaws.com" }, Action: ["sts:AssumeRole", "sts:TagSession"] }] }),
});
new aws.iam.RolePolicy("read-assets", {
  role: role.id,
  policy: assets.arn.apply(arn =&gt; JSON.stringify({ Version: "2012-10-17", Statement: [{
    Effect: "Allow", Action: ["s3:GetObject", "s3:ListBucket"], Resource: [arn, arn + "/*"] }] })),
});
new aws.eks.PodIdentityAssociation("web", {
  clusterName: cluster.eksCluster.name, namespace: "shop", serviceAccount: "web", roleArn: role.arn,
});
export const kubeconfig = cluster.kubeconfig;</pre>
<p>The first is plain TypeScript. The second is what trips everyone. <code>assets.arn</code> isn't a string, it's an <code>Output&lt;string&gt;</code>: a promise of a value that is known only after the bucket exists. You transform it with <code>.apply()</code> or <code>pulumi.interpolate</code>, never with string concatenation.</p>
<p><strong>AWS CDK</strong> doesn't call the APIs. It <em>synthesizes a CloudFormation template</em> from your code and lets CloudFormation deploy it. Its high-level (L2) constructs also write IAM for you. Find the line that replaces the whole IAM policy:</p>
<pre>import { Stack, StackProps, RemovalPolicy } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as eks from "aws-cdk-lib/aws-eks";
import { KubectlV33Layer } from "@aws-cdk/lambda-layer-kubectl-v33";
import { Construct } from "constructs";

export class ShopStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const vpc = new ec2.Vpc(this, "Vpc", { ipAddresses: ec2.IpAddresses.cidr("10.20.0.0/16"), maxAzs: 3, natGateways: 1 });
    const assets = new s3.Bucket(this, "Assets", { enforceSSL: true, removalPolicy: RemovalPolicy.RETAIN });
    const cluster = new eks.Cluster(this, "Shop", {
      version: eks.KubernetesVersion.V1_33,
      kubectlLayer: new KubectlV33Layer(this, "Kubectl"),
      vpc, defaultCapacity: 2, defaultCapacityInstance: new ec2.InstanceType("m7i.large"),
    });
    const ns = cluster.addManifest("Ns", { apiVersion: "v1", kind: "Namespace", metadata: { name: "shop" } });
    const sa = cluster.addServiceAccount("Web", { name: "web", namespace: "shop",
      identityType: eks.IdentityType.POD_IDENTITY });
    sa.node.addDependency(ns);
    assets.grantRead(sa);              // writes the least-privilege IAM policy for you
  }
}</pre>
<p>It's <code>assets.grantRead(sa)</code>. One line gives a correct policy, including KMS decrypt if the bucket is encrypted with KMS. The price is in the cluster: this classic EKS construct deploys helper Lambdas (the kubectl layer) and custom resources to talk to it. The newer <code>aws-eks-v2</code> module, now stable, uses native CloudFormation resources and access entries, so prefer it for a new cluster.</p>
<p>You may also meet a third name, <strong>CDKTF</strong> (CDK for Terraform), which had the same style of constructs and produced Terraform JSON. HashiCorp deprecated it and archived the repository on <strong>10 December 2025</strong>, because it didn't find product-market fit. There are no more fixes or provider bindings. The official exit is <code>cdktf synth --hcl</code>, which exports the project to plain HCL for Terraform or OpenTofu. Teams that want to stay code-first usually move to Pulumi, which has a conversion path.</p>
<p>The code looks different in each tool, but you'd get used to any of them. The next difference is one you'd feel at three in the morning.</p>`,
        he: `<p>יש לזה שני כלים, ומתחת לפני השטח הם עובדים אחרת לגמרי. <strong>Pulumi</strong> קורא ל-APIs של הענן בעצמו, ברוב המשאבים ב-AWS דרך providers שנגזרו מאלה של Terraform, ומחזיק state משלו. הסתכל על התנאי הרגיל <code>env === "prod"</code>, ואז על <code>assets.arn.apply</code>:</p>
<pre>import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import * as awsx from "@pulumi/awsx";
import * as eks from "@pulumi/eks";

const env = pulumi.getStack();                      // stack = dev | prod
const vpc = new awsx.ec2.Vpc("shop", {
  cidrBlock: "10.20.0.0/16",
  numberOfAvailabilityZones: 3,
  natGateways: { strategy: env === "prod" ? "OnePerAz" : "Single" },
});
const assets = new aws.s3.Bucket("assets", { forceDestroy: env !== "prod" });

const cluster = new eks.Cluster("shop", {
  vpcId: vpc.vpcId,
  privateSubnetIds: vpc.privateSubnetIds,
  publicSubnetIds: vpc.publicSubnetIds,
  instanceType: "m7i.large",
  desiredCapacity: 2, minSize: 2, maxSize: 5,
  authenticationMode: eks.AuthenticationMode.Api,
});
new aws.eks.Addon("pod-identity", { clusterName: cluster.eksCluster.name, addonName: "eks-pod-identity-agent" });

const role = new aws.iam.Role("web", {
  assumeRolePolicy: JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow",
    Principal: { Service: "pods.eks.amazonaws.com" }, Action: ["sts:AssumeRole", "sts:TagSession"] }] }),
});
new aws.iam.RolePolicy("read-assets", {
  role: role.id,
  policy: assets.arn.apply(arn =&gt; JSON.stringify({ Version: "2012-10-17", Statement: [{
    Effect: "Allow", Action: ["s3:GetObject", "s3:ListBucket"], Resource: [arn, arn + "/*"] }] })),
});
new aws.eks.PodIdentityAssociation("web", {
  clusterName: cluster.eksCluster.name, namespace: "shop", serviceAccount: "web", roleArn: role.arn,
});
export const kubeconfig = cluster.kubeconfig;</pre>
<p>הראשון הוא TypeScript פשוט. השני מפיל את כולם. <code>assets.arn</code> הוא לא מחרוזת אלא <code>Output&lt;string&gt;</code>: הבטחה לערך שיהיה ידוע רק אחרי שה-bucket קיים. משנים אותו עם <code>.apply()</code> או <code>pulumi.interpolate</code>, ואף פעם לא עם שרשור מחרוזות.</p>
<p>לעומתו, <strong>AWS CDK</strong> לא קורא ל-APIs. הוא <em>מייצר template של CloudFormation</em> מהקוד שלך ונותן ל-CloudFormation לפרוס אותו. ה-constructs ברמה הגבוהה (L2) גם כותבים בשבילך את ה-IAM. מצא את השורה שמחליפה את כל ה-IAM policy:</p>
<pre>import { Stack, StackProps, RemovalPolicy } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as eks from "aws-cdk-lib/aws-eks";
import { KubectlV33Layer } from "@aws-cdk/lambda-layer-kubectl-v33";
import { Construct } from "constructs";

export class ShopStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const vpc = new ec2.Vpc(this, "Vpc", { ipAddresses: ec2.IpAddresses.cidr("10.20.0.0/16"), maxAzs: 3, natGateways: 1 });
    const assets = new s3.Bucket(this, "Assets", { enforceSSL: true, removalPolicy: RemovalPolicy.RETAIN });
    const cluster = new eks.Cluster(this, "Shop", {
      version: eks.KubernetesVersion.V1_33,
      kubectlLayer: new KubectlV33Layer(this, "Kubectl"),
      vpc, defaultCapacity: 2, defaultCapacityInstance: new ec2.InstanceType("m7i.large"),
    });
    const ns = cluster.addManifest("Ns", { apiVersion: "v1", kind: "Namespace", metadata: { name: "shop" } });
    const sa = cluster.addServiceAccount("Web", { name: "web", namespace: "shop",
      identityType: eks.IdentityType.POD_IDENTITY });
    sa.node.addDependency(ns);
    assets.grantRead(sa);              // writes the least-privilege IAM policy for you
  }
}</pre>
<p>זאת <code>assets.grantRead(sa)</code>. שורה אחת נותנת policy נכונה, כולל KMS decrypt אם ה-bucket מוצפן ב-KMS. המחיר נמצא ב-cluster: ה-construct הקלאסי הזה של EKS פורס Lambdas עזר (ה-kubectl layer) ו-custom resources כדי לדבר איתו. המודול החדש יותר, <code>aws-eks-v2</code>, כבר יציב, ומשתמש במשאבי CloudFormation רגילים וב-access entries, אז העדף אותו ל-cluster חדש.</p>
<p>אולי תפגוש גם שם שלישי, <strong>CDKTF</strong> (CDK for Terraform), עם אותו סגנון של constructs, שהפיק JSON של Terraform. HashiCorp סימנו אותו deprecated והעבירו את ה-repo ל-archive ב-<strong>10 בדצמבר 2025</strong>, כי לא נמצא לו product-market fit. אין יותר תיקונים ואין bindings חדשים ל-providers. היציאה הרשמית היא <code>cdktf synth --hcl</code>, שמייצא את הפרויקט ל-HCL רגיל בשביל Terraform או OpenTofu. צוותים שרוצים להישאר code-first עוברים בדרך כלל ל-Pulumi, שיש לו מסלול המרה.</p>
<p>הקוד נראה אחרת בכל כלי, אבל לכל אחד מהם היית מתרגל. את ההבדל הבא היית מרגיש בשלוש בלילה.</p>`
      }
    },
    {
      h: { en: "Where is the truth, and what happens when a deploy fails?", he: "איפה האמת, ומה קורה כש-deploy נכשל?" },
      body: {
        en: `<p>Every tool has to know what it owns, show you what it will change, and cope with a failure or with somebody's edit in the console. Read this table by columns, one tool at a time, and look for the row that would worry you most:</p>
<table>
<tr><th></th><th>Terraform / OpenTofu</th><th>Bicep</th><th>Pulumi</th><th>AWS CDK</th></tr>
<tr><td>State</td><td>JSON state file in a backend you own (S3, azurerm, GCS, HCP Terraform). Contains secrets in plaintext</td><td>None. ARM is the source of truth; each run leaves a <em>deployment</em> record (max 800 per resource group, oldest auto-deleted)</td><td>Checkpoint per stack in Pulumi Cloud (default) or a self-managed backend (<code>s3://</code>, <code>azblob://</code>, <code>gs://</code>); secrets encrypted per stack</td><td>The CloudFormation stack, owned by AWS. Max 500 resources per stack</td></tr>
<tr><td>Preview</td><td><code>terraform plan -out=tfplan</code>; applying the saved plan does exactly that or fails as stale</td><td><code>az deployment group what-if</code>: helpful but noisy (server-side defaults show as changes), and not a binding plan</td><td><code>pulumi preview --diff</code>; update plans (<code>--save-plan</code>) exist but are not the default workflow</td><td><code>cdk diff</code> compares templates; a CloudFormation <em>change set</em> is the authoritative preview (shows replacements)</td></tr>
<tr><td>Failure mid-deploy</td><td>Partial apply; state records what was created; fix and re-apply</td><td>Deployment fails; already-PUT resources stay</td><td>Partial; state records progress; <code>pulumi cancel</code> / re-run</td><td>Automatic rollback of the whole stack (can stick in <code>UPDATE_ROLLBACK_FAILED</code>)</td></tr>
<tr><td>Drift</td><td><code>plan -refresh-only</code>, or <code>plan -detailed-exitcode</code> on a schedule</td><td>Re-run what-if; prevent it with deployment stack deny settings</td><td><code>pulumi refresh</code> / <code>pulumi preview --refresh</code>; scheduled drift detection in Pulumi Cloud</td><td><code>aws cloudformation detect-stack-drift</code> (not every resource type supported); CFN never auto-corrects</td></tr>
</table>
<p>CloudFormation is the only one that undoes a failed deploy by itself. Terraform's saved plan is the strongest preview: it does exactly what it showed, or refuses. Bicep is the only one with nothing to lose.</p>
<p>That last point is the big mental shift for an Azure engineer. In Terraform and Pulumi the state file <em>is</em> the ownership. Lose it, and the tool thinks nothing exists: the next apply creates duplicates or fails on name conflicts. That's why the backend gets versioning, encryption and locking.</p>
<p>So we know how each tool behaves on one stack. What happens when ten teams use it?</p>`,
        he: `<p>כל כלי צריך לדעת מה שייך לו, להראות לך מה הוא עומד לשנות, ולהתמודד עם כשל או עם עריכה של מישהו ב-console. קרא את הטבלה לפי עמודות, כלי אחד בכל פעם, וחפש את השורה שהכי הייתה מדאיגה אותך:</p>
<table>
<tr><th></th><th>Terraform / OpenTofu</th><th>Bicep</th><th>Pulumi</th><th>AWS CDK</th></tr>
<tr><td>State</td><td>קובץ state ב-JSON ב-backend שלך (S3, azurerm, GCS, HCP Terraform). מכיל סודות כ-plaintext</td><td>אין. ה-ARM הוא מקור האמת; כל הרצה משאירה רשומת <em>deployment</em> (עד 800 ל-resource group, הישנות נמחקות אוטומטית)</td><td>Checkpoint לכל stack ב-Pulumi Cloud (ברירת מחדל) או ב-backend עצמאי (<code>s3://</code>, <code>azblob://</code>, <code>gs://</code>); סודות מוצפנים לכל stack</td><td>ה-stack של CloudFormation, ש-AWS מחזיקים. עד 500 משאבים ל-stack</td></tr>
<tr><td>Preview</td><td><code>terraform plan -out=tfplan</code>; הרצת ה-plan השמור עושה בדיוק את זה, או נכשלת כ-stale</td><td><code>az deployment group what-if</code>: מועיל אבל רועש (defaults של השרת מופיעים כשינויים), ולא מחייב</td><td><code>pulumi preview --diff</code>; יש update plans (<code>--save-plan</code>), אבל זה לא ה-workflow הרגיל</td><td><code>cdk diff</code> משווה templates; ה-<em>change set</em> של CloudFormation הוא ה-preview המחייב (מראה replacements)</td></tr>
<tr><td>כשל באמצע</td><td>Apply חלקי; ה-state רושם מה נוצר; מתקנים ומריצים שוב</td><td>ה-deployment נכשל; משאבים שכבר עברו PUT נשארים</td><td>חלקי; ה-state רושם התקדמות; <code>pulumi cancel</code> או הרצה חוזרת</td><td>Rollback אוטומטי לכל ה-stack (יכול להיתקע ב-<code>UPDATE_ROLLBACK_FAILED</code>)</td></tr>
<tr><td>Drift</td><td><code>plan -refresh-only</code>, או <code>plan -detailed-exitcode</code> מתוזמן</td><td>להריץ what-if שוב; למנוע עם deny settings של deployment stack</td><td><code>pulumi refresh</code> / <code>pulumi preview --refresh</code>; זיהוי drift מתוזמן ב-Pulumi Cloud</td><td><code>aws cloudformation detect-stack-drift</code> (לא כל סוגי המשאבים נתמכים); CFN לא מתקן לבד</td></tr>
</table>
<p>רק CloudFormation מבטל לבד deploy שנכשל. ה-plan השמור של Terraform הוא ה-preview החזק ביותר: הוא עושה בדיוק את מה שהראה, או מסרב. ול-Bicep, היחיד מביניהם, אין מה לאבד.</p>
<p>הנקודה האחרונה היא השינוי המחשבתי הגדול למהנדס Azure. ב-Terraform וב-Pulumi קובץ ה-state <em>הוא</em> הבעלות. אם הוא אבד, הכלי חושב ששום דבר לא קיים: ה-apply הבא יוצר כפילויות או נכשל על התנגשות שמות. לכן ה-backend מקבל versioning, הצפנה ו-locking.</p>
<p>אז אנחנו יודעים איך כל כלי מתנהג על stack אחד. מה קורה כשעשרה צוותים משתמשים בו?</p>`
      }
    },
    {
      h: { en: "When ten teams use it: reuse, tests, secrets and import", he: "כשעשרה צוותים משתמשים בו: reuse, בדיקות, סודות ו-import" },
      body: {
        en: `<p>Then you need to share code, test it, keep secrets out of it, and adopt things that already exist. All four tools can do all of it, but not equally well:</p>
<table>
<tr><th></th><th>Terraform</th><th>Bicep</th><th>Pulumi</th><th>AWS CDK</th></tr>
<tr><td>Reuse</td><td>Modules from the public/private registry or Git (<code>?ref=v3.2.1</code>)</td><td>Bicep modules; publish to ACR as a private registry (<code>br:myacr.azurecr.io/bicep/aks:1.4.0</code>); Azure Verified Modules (<code>br/public:avm/res/...</code>)</td><td>ComponentResource classes; packaged multi-language components</td><td>Constructs (L1 raw, L2 opinionated, L3 patterns); Construct Hub; jsii for multi-language</td></tr>
<tr><td>Testing</td><td><code>terraform test</code> (<code>.tftest.hcl</code>, mock providers since 1.7), <code>tflint</code></td><td>Built-in linter (<code>bicepconfig.json</code>), PSRule for Azure, what-if in CI</td><td>Unit tests with mocks (<code>pulumi.runtime.setMocks</code>), policy packs (CrossGuard)</td><td><code>Template.fromStack()</code> assertions, snapshot tests, cdk-nag</td></tr>
<tr><td>Secrets</td><td>Mark <code>sensitive</code> (hides output, still in state); ephemeral resources (1.10) and write-only arguments (1.11) keep values out of state</td><td><code>@secure()</code> params; <code>getSecret()</code> from Key Vault in the params file</td><td><code>pulumi config set --secret</code>, encrypted in state; Pulumi ESC for env-wide secrets</td><td>Secrets Manager dynamic references; never plaintext in the template</td></tr>
<tr><td>Import existing</td><td><code>import {}</code> blocks + <code>plan -generate-config-out=gen.tf</code></td><td>Declare it with the same name (ARM PUT adopts it; careful, it overwrites properties) or reference with <code>existing</code></td><td><code>pulumi import</code> generates code; or the <code>import</code> resource option</td><td><code>cdk import</code>; <code>cdk migrate --from-scan</code> generates an app from existing resources</td></tr>
</table>
<p>The Secrets row deserves a second look. In Terraform, <code>sensitive</code> only hides a value from the output, and it's still in the state. Only ephemeral resources and write-only arguments keep it out.</p>
<p>The Testing row is where a real programming language helps most. Compare a Terraform test with a CDK one:</p>
<pre># Terraform: a real test file (tests/assets.tftest.hcl)
run "bucket_is_named_per_env" {
  command = plan
  variables { env = "dev" }
  assert {
    condition     = aws_s3_bucket.assets.bucket == "shop-assets-dev"
    error_message = "bucket name must include the env"
  }
}

// CDK: assert the synthesized template
const t = Template.fromStack(new ShopStack(app, "Test"));
t.hasResourceProperties("AWS::S3::Bucket", { PublicAccessBlockConfiguration: Match.anyValue() });</pre>
<p>The Terraform test makes a plan and checks one value in it. The CDK test runs in a normal unit-test framework, against the template in memory, without a cloud account. Pulumi is similar, with mocks instead of a template.</p>
<p>We now have enough to go back to the meeting.</p>`,
        he: `<p>אז צריך לשתף קוד, לבדוק אותו, לשמור סודות מחוץ אליו, ולאמץ דברים שכבר קיימים. כל ארבעת הכלים יודעים לעשות את הכול, אבל לא באותה איכות:</p>
<table>
<tr><th></th><th>Terraform</th><th>Bicep</th><th>Pulumi</th><th>AWS CDK</th></tr>
<tr><td>Reuse</td><td>Modules מה-registry הציבורי/הפרטי או מ-Git (<code>?ref=v3.2.1</code>)</td><td>Bicep modules; פרסום ל-ACR כ-registry פרטי (<code>br:myacr.azurecr.io/bicep/aks:1.4.0</code>); Azure Verified Modules (<code>br/public:avm/res/...</code>)</td><td>מחלקות ComponentResource; components ארוזים לכמה שפות</td><td>Constructs (L1 גולמי, L2 דעתני, L3 patterns); Construct Hub; jsii לריבוי שפות</td></tr>
<tr><td>בדיקות</td><td><code>terraform test</code> (<code>.tftest.hcl</code>, mock providers מגרסה 1.7), <code>tflint</code></td><td>Linter מובנה (<code>bicepconfig.json</code>), PSRule for Azure, what-if ב-CI</td><td>Unit tests עם mocks (<code>pulumi.runtime.setMocks</code>), policy packs (CrossGuard)</td><td>Assertions עם <code>Template.fromStack()</code>, snapshot tests, cdk-nag</td></tr>
<tr><td>סודות</td><td>סימון <code>sensitive</code> (מסתיר בפלט, עדיין ב-state); ephemeral resources (1.10) ו-write-only arguments (1.11) משאירים ערכים מחוץ ל-state</td><td>פרמטרים עם <code>@secure()</code>; <code>getSecret()</code> מ-Key Vault בקובץ הפרמטרים</td><td><code>pulumi config set --secret</code>, מוצפן ב-state; Pulumi ESC לסודות ברמת סביבה</td><td>Dynamic references ל-Secrets Manager; אף פעם לא plaintext ב-template</td></tr>
<tr><td>Import של קיים</td><td>בלוקים של <code>import {}</code> + <code>plan -generate-config-out=gen.tf</code></td><td>להצהיר עליו עם אותו שם (ה-PUT של ARM מאמץ אותו; זהירות, הוא דורס properties) או הפניה עם <code>existing</code></td><td><code>pulumi import</code> מייצר קוד; או ה-resource option בשם <code>import</code></td><td><code>cdk import</code>; <code>cdk migrate --from-scan</code> מייצר app ממשאבים קיימים</td></tr>
</table>
<p>שורת הסודות שווה מבט שני. ב-Terraform, הסימון <code>sensitive</code> רק מסתיר ערך מהפלט, והוא עדיין נמצא ב-state. רק ephemeral resources ו-write-only arguments משאירים אותו בחוץ.</p>
<p>בשורת הבדיקות שפת תכנות אמיתית עוזרת הכי הרבה. השווה בדיקה של Terraform לבדיקה של CDK:</p>
<pre># Terraform: a real test file (tests/assets.tftest.hcl)
run "bucket_is_named_per_env" {
  command = plan
  variables { env = "dev" }
  assert {
    condition     = aws_s3_bucket.assets.bucket == "shop-assets-dev"
    error_message = "bucket name must include the env"
  }
}

// CDK: assert the synthesized template
const t = Template.fromStack(new ShopStack(app, "Test"));
t.hasResourceProperties("AWS::S3::Bucket", { PublicAccessBlockConfiguration: Match.anyValue() });</pre>
<p>הבדיקה של Terraform יוצרת plan ובודקת בו ערך אחד. הבדיקה של CDK רצה ב-framework רגיל של unit tests, מול ה-template שבזיכרון, בלי account בענן. ב-Pulumi זה דומה, עם mocks במקום template.</p>
<p>עכשיו יש לנו מספיק כדי לחזור לישיבה.</p>`
      }
    },
    {
      h: { en: "Back in the meeting: which one?", he: "בחזרה לישיבה: במה בוחרים?" },
      body: {
        en: `<p>The people in that room weren't arguing about tools. They were describing different companies. Find yours in the first column:</p>
<table>
<tr><th>Situation</th><th>Pick</th><th>Why</th></tr>
<tr><td>Azure-only shop, ops-heavy team</td><td>Bicep + deployment stacks</td><td>Day-0 support for new Azure API versions, no state to protect, AVM modules</td></tr>
<tr><td>AWS-only, app developers own their infra</td><td>AWS CDK</td><td><code>grant*()</code> methods, CloudFormation rollback, same language as the app</td></tr>
<tr><td>Multi-cloud or many SaaS providers (Datadog, Cloudflare, GitHub, PagerDuty)</td><td>Terraform / OpenTofu</td><td>Largest provider ecosystem, most hiring familiarity, plan files are reviewable</td></tr>
<tr><td>Platform team building reusable abstractions with real tests</td><td>Pulumi</td><td>Classes, packages, unit tests, any provider Terraform has</td></tr>
<tr><td>Existing CDKTF codebase</td><td>Migrate</td><td><code>cdktf synth --hcl</code> to Terraform, or convert to Pulumi; do not start new work on it</td></tr>
<tr><td>Licence concerns about BSL</td><td>OpenTofu</td><td>MPL-licensed fork, drop-in for most configs (see <code>iac-landscape</code>)</td></tr>
</table>
<p>So the Azure engineer is right if everything is on Azure, the developer is right if app teams own their infrastructure, and the Terraform veteran is right the moment there are two clouds or a dozen SaaS providers.</p>
<blockquote>💡 A sentence for an interview: "The language matters less than the state model and the review loop. I want a preview a reviewer can trust, a backend I can recover, and drift I detect before it detects me. For AWS plus a dozen SaaS providers that is Terraform. For an Azure-only estate I would not fight Bicep."</blockquote>
<p>What to remember: ask where the truth lives and what a failed deploy leaves behind, and only then look at the syntax. If you chose Terraform, continue to <a href="#/lesson/terraform-production-workflow">Terraform in production</a>, which protects that state file. For OpenTofu and the licence question, read <a href="#/lesson/iac-landscape">the IaC landscape</a>.</p>`,
        he: `<p>האנשים בחדר ההוא לא התווכחו על כלים. הם תיארו חברות שונות. מצא את שלך בעמודה הראשונה:</p>
<table>
<tr><th>מצב</th><th>בחירה</th><th>למה</th></tr>
<tr><td>ארגון Azure בלבד, צוות עם הרבה ops</td><td>Bicep + deployment stacks</td><td>תמיכה מהיום הראשון ב-API versions חדשים של Azure, אין state לשמור עליו, module-ים של AVM</td></tr>
<tr><td>AWS בלבד, המפתחים מחזיקים את התשתית שלהם</td><td>AWS CDK</td><td>מתודות <code>grant*()</code>, rollback של CloudFormation, אותה שפה כמו האפליקציה</td></tr>
<tr><td>ריבוי עננים או הרבה ספקי SaaS (Datadog, Cloudflare, GitHub, PagerDuty)</td><td>Terraform / OpenTofu</td><td>האקוסיסטם הכי גדול של providers, הכי מוכר בגיוס, קבצי plan שאפשר לעשות להם review</td></tr>
<tr><td>צוות platform שבונה הפשטות לשימוש חוזר עם בדיקות אמיתיות</td><td>Pulumi</td><td>מחלקות, packages, unit tests, וכל provider שיש ל-Terraform</td></tr>
<tr><td>קוד קיים ב-CDKTF</td><td>מיגרציה</td><td><code>cdktf synth --hcl</code> ל-Terraform, או המרה ל-Pulumi; לא מתחילים עליו עבודה חדשה</td></tr>
<tr><td>חשש מרישיון ה-BSL</td><td>OpenTofu</td><td>Fork ברישיון MPL, תחליף ישיר לרוב הקונפיגורציות (ראה <code>iac-landscape</code>)</td></tr>
</table>
<p>כלומר מהנדס ה-Azure צודק אם הכול ב-Azure, המפתח צודק אם צוותי האפליקציה מחזיקים את התשתית שלהם, וותיק ה-Terraform צודק ברגע שיש שני עננים או תריסר ספקי SaaS.</p>
<blockquote>💡 משפט לראיון: "השפה פחות חשובה ממודל ה-state ומלולאת ה-review. אני רוצה preview שה-reviewer יכול לסמוך עליו, backend שאני יודע לשחזר, ו-drift שאני מזהה לפני שהוא מזהה אותי. בשביל AWS ועוד תריסר ספקי SaaS זה Terraform. בסביבה שכולה Azure, לא הייתי נלחם ב-Bicep."</blockquote>
<p>מה לזכור: שאל קודם איפה האמת נשמרת ומה נשאר אחרי deploy שנכשל, ורק אז הסתכל על ה-syntax. אם בחרת ב-Terraform, המשך אל השיעור על <a href="#/lesson/terraform-production-workflow">Terraform ב-production</a>, שמגן על קובץ ה-state הזה. על OpenTofu ועל שאלת הרישיון קרא בשיעור על <a href="#/lesson/iac-landscape">מפת כלי ה-IaC</a>.</p>`
      }
    }
  ],
  diagram: "Terraform/Pulumi:  code --plan/preview--> provider APIs   (state file = ownership)\nBicep:             code --build--> ARM JSON --PUT--> ARM            (ARM = truth, no state)\nAWS CDK:           code --synth--> CFN template --change set--> CloudFormation stack (rollback)\nCDKTF:             code --synth--> TF JSON --> terraform   (archived Dec 2025: export with synth --hcl)",
  handsOn: [
    { cmd: "terraform plan -out=tfplan && terraform show -json tfplan | jq '.resource_changes[] | {address, actions: .change.actions}'", what: { en: "Save a binding plan and list every resource address with its action (create/update/delete/replace). This JSON is what policy tools and reviewers consume.", he: "שומר plan מחייב ומציג כל כתובת משאב עם הפעולה שלה (create/update/delete/replace). את ה-JSON הזה צורכים כלי policy וה-reviewers." } },
    { cmd: "az deployment group what-if -g rg-shop-dev -f main.bicep -p env=dev --result-format ResourceIdOnly", what: { en: "Bicep's preview. ResourceIdOnly cuts the property-level noise when you only want to know what gets created or deleted.", he: "ה-preview של Bicep. המצב ResourceIdOnly חותך את הרעש ברמת ה-properties כשאתה רק רוצה לדעת מה נוצר ומה נמחק." } },
    { cmd: "az stack group create -n shop-dev -g rg-shop-dev -f main.bicep --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete", what: { en: "Deploy as a deployment stack: resources removed from the file get deleted, and portal edits are blocked.", he: "פריסה כ-deployment stack: משאבים שהוסרו מהקובץ נמחקים, ועריכות מה-portal נחסמות." } },
    { cmd: "pulumi preview --diff --stack dev && pulumi refresh --stack dev --preview-only", what: { en: "Show property-level changes, then show drift between the Pulumi state and the real cloud without writing anything.", he: "מציג שינויים ברמת ה-properties, ואחר כך מראה drift בין ה-state של Pulumi לענן האמיתי, בלי לכתוב כלום." } },
    { cmd: "cdk synth ShopStack > /tmp/shop.yaml && cdk diff ShopStack", what: { en: "See the CloudFormation template CDK generates (count the IAM statements grantRead wrote), then diff it against the deployed stack.", he: "מציג את ה-template של CloudFormation ש-CDK מייצר (תספור כמה IAM statements נכתבו ע\"י grantRead), ואז משווה מול ה-stack הפרוס." } }
  ],
  mnemonic: {
    en: "Notebook, Registry, Notebook-in-code, Building department: Terraform keeps notes, Bicep asks ARM, Pulumi keeps notes in TypeScript, CDK hands it to CloudFormation. CDKTF retired in Dec 2025.",
    he: "מחברת, רשם, מחברת-בקוד, מחלקת בנייה: Terraform רושם לעצמו, Bicep שואל את ה-ARM, Pulumi רושם ב-TypeScript, ו-CDK מעביר ל-CloudFormation. CDKTF פרש בדצמבר 2025."
  },
  pitfalls: [
    { en: "Assuming Bicep deletes what you removed. Incremental mode leaves orphans running; use deployment stacks with actionOnUnmanage, or you will find a forgotten AKS cluster on the bill.", he: "להניח ש-Bicep מוחק את מה שהסרת. מצב Incremental משאיר יתומים רצים. תשתמש ב-deployment stacks עם actionOnUnmanage, אחרת תמצא cluster של AKS נשכח בחשבונית." },
    { en: "Treating what-if or cdk diff like a Terraform saved plan. Neither is binding; what-if has false positives, and cdk diff on templates can miss replacements that a change set would show.", he: "להתייחס ל-what-if או ל-cdk diff כמו ל-plan שמור של Terraform. אף אחד מהם לא מחייב: ל-what-if יש false positives, ו-cdk diff על templates יכול לפספס replacements שה-change set היה מראה." },
    { en: "Concatenating a Pulumi Output as a string. You get 'Calling [toString] on an Output' in the resource name; use pulumi.interpolate or apply().", he: "לשרשר Output של Pulumi כמחרוזת. תקבל 'Calling [toString] on an Output' בשם המשאב. תשתמש ב-pulumi.interpolate או ב-apply()." },
    { en: "Starting a new project on CDKTF because an old blog post recommends it. It is archived; there will be no new provider bindings, so it rots with every provider release.", he: "להתחיל פרויקט חדש על CDKTF כי פוסט ישן המליץ עליו. הוא ב-archive, לא יהיו bindings חדשים ל-providers, והוא יירקב עם כל release של provider." }
  ],
  interview: [
    {
      q: { en: "You are moving from Bicep to Terraform. What changes in how you operate, not just how you write code?", he: "אתה עובר מ-Bicep ל-Terraform. מה משתנה באופן התפעול, לא רק באיך שכותבים קוד?" },
      a: { en: "State becomes a critical asset: remote backend with versioning, encryption and locking, a recovery runbook, and least-privilege access since it holds secrets. Plans become binding artifacts reviewed in PRs and applied exactly. Deletion semantics flip: removing a resource from code destroys it, so I review deletes carefully and use moved/removed blocks for refactors. Drift is something I detect on a schedule rather than prevent with deny settings. And I lose day-0 Azure API coverage; azurerm sometimes lags, so azapi fills gaps.", he: "ה-state הופך לנכס קריטי: backend מרוחק עם versioning, הצפנה ו-locking, runbook לשחזור, והרשאות מינימליות כי יש בו סודות. ה-plan הופך ל-artifact מחייב שעובר review ב-PR ומורץ בדיוק כמו שהוא. סמנטיקת המחיקה מתהפכת: הסרת משאב מהקוד מוחקת אותו, אז אני בודק deletes בזהירות ומשתמש בבלוקים של moved/removed ב-refactors. את ה-drift אני מזהה בתזמון במקום למנוע אותו עם deny settings. ואני מאבד כיסוי מהיום הראשון של ה-API של Azure: לפעמים azurerm מפגר, ו-azapi משלים את הפער." }
    },
    {
      q: { en: "When would you choose AWS CDK over Terraform for an AWS-only company?", he: "מתי היית בוחר AWS CDK על פני Terraform בחברה שהיא AWS בלבד?" },
      a: { en: "When app teams own their infra and write TypeScript or Python anyway: L2 constructs and grant methods produce correct IAM with far less code, CloudFormation gives automatic rollback, and there is no state backend to run. I would stay on Terraform when we manage many non-AWS providers, need reviewable plan files for compliance, or have stacks that would exceed CloudFormation's 500-resource limit or its slow update times.", he: "כשצוותי האפליקציה מחזיקים את התשתית שלהם וכותבים TypeScript או Python ממילא: constructs ברמת L2 ומתודות grant מייצרים IAM נכון עם הרבה פחות קוד, CloudFormation נותן rollback אוטומטי, ואין backend של state להחזיק. הייתי נשאר על Terraform כשמנהלים הרבה providers שאינם AWS, כשצריך קבצי plan ל-compliance, או כשה-stacks יעברו את מגבלת 500 המשאבים של CloudFormation או את זמני העדכון האיטיים שלו." }
    },
    {
      q: { en: "What happened to CDKTF and what would you do with an existing CDKTF repo?", he: "מה קרה ל-CDKTF ומה היית עושה עם repo קיים שכתוב בו?" },
      a: { en: "HashiCorp deprecated it and archived the repo on 10 December 2025; no fixes or new provider bindings. I would freeze feature work, run cdktf synth --hcl to export to HCL, verify with terraform plan that the exported config shows no changes against the existing state, and then continue on Terraform or OpenTofu. If the team values code-first, Pulumi is the alternative, but that is a bigger migration with a state import.", he: "HashiCorp סימנו אותו deprecated והעבירו את ה-repo ל-archive ב-10 בדצמבר 2025: אין תיקונים ואין bindings חדשים ל-providers. הייתי מקפיא פיתוח פיצ'רים, מריץ cdktf synth --hcl כדי לייצא ל-HCL, מוודא עם terraform plan שהקונפיגורציה המיוצאת לא מראה שינויים מול ה-state הקיים, וממשיך על Terraform או OpenTofu. אם הצוות מעדיף code-first, החלופה היא Pulumi, אבל זו מיגרציה גדולה יותר עם import של state." }
    }
  ],
  quiz: [
    {
      q: { en: "You delete a storage account from main.bicep and redeploy with the default command. What happens?", he: "מחקת storage account מ-main.bicep ועשית deploy מחדש עם הפקודה הרגילה. מה קורה?" },
      options: [
        { en: "It is deleted, like terraform apply", he: "הוא נמחק, כמו ב-terraform apply" },
        { en: "Nothing: Incremental mode leaves it in place", he: "כלום: מצב Incremental משאיר אותו במקום" },
        { en: "The deployment fails with a conflict", he: "ה-deployment נכשל עם conflict" },
        { en: "It is moved to a soft-deleted state for 14 days", he: "הוא עובר ל-soft-delete ל-14 יום" }
      ],
      answer: 1,
      explain: { en: "ARM deployments default to Incremental: resources not in the template are left alone. Deployment stacks with actionOnUnmanage=deleteResources give Terraform-like delete semantics.", he: "Deployments של ARM הם Incremental כברירת מחדל: משאבים שלא ב-template נשארים. Deployment stacks עם actionOnUnmanage=deleteResources נותנים סמנטיקת מחיקה כמו ב-Terraform." }
    },
    {
      q: { en: "Which tool's deployment is automatically rolled back as a unit when one resource fails?", he: "ב-deploy של איזה כלי מתבצע rollback אוטומטי של הכל כיחידה כשמשאב אחד נכשל?" },
      options: [
        { en: "Terraform", he: "Terraform" },
        { en: "Pulumi", he: "Pulumi" },
        { en: "AWS CDK (via CloudFormation)", he: "AWS CDK (דרך CloudFormation)" },
        { en: "Bicep", he: "Bicep" }
      ],
      answer: 2,
      explain: { en: "CloudFormation rolls back the whole stack update. Terraform, Pulumi and ARM leave partially applied resources and record or report progress.", he: "CloudFormation עושה rollback לכל עדכון ה-stack. Terraform, Pulumi ו-ARM משאירים משאבים שהוחלו חלקית ורושמים או מדווחים את ההתקדמות." }
    },
    {
      q: { en: "Why is the Bicep role assignment name built with guid(sa.id, webId.id, roleId)?", he: "למה השם של ה-role assignment ב-Bicep נבנה עם guid(sa.id, webId.id, roleId)?" },
      options: [
        { en: "Role assignment names must be GUIDs, and a deterministic GUID keeps redeploys idempotent", he: "שמות של role assignments חייבים להיות GUID, ו-GUID דטרמיניסטי שומר על deploy חוזר אידמפוטנטי" },
        { en: "To encrypt the assignment", he: "כדי להצפין את ה-assignment" },
        { en: "Because Bicep has no string type", he: "כי ל-Bicep אין טיפוס string" },
        { en: "To make it random each time for security", he: "כדי שיהיה רנדומלי בכל פעם, בשביל אבטחה" }
      ],
      answer: 0,
      explain: { en: "A new random GUID on every run would try to create a second identical assignment and fail with RoleAssignmentExists.", he: "GUID רנדומלי חדש בכל הרצה ינסה ליצור assignment זהה שני וייכשל עם RoleAssignmentExists." }
    },
    {
      q: { en: "What is HashiCorp's recommended exit for a CDKTF project after the December 2025 deprecation?", he: "מה היציאה ש-HashiCorp ממליצים עליה לפרויקט CDKTF אחרי ה-deprecation בדצמבר 2025?" },
      options: [
        { en: "Upgrade to CDKTF 1.0", he: "לשדרג ל-CDKTF 1.0" },
        { en: "Rewrite in Bicep", he: "לכתוב מחדש ב-Bicep" },
        { en: "Export to HCL with cdktf synth --hcl and continue on Terraform", he: "לייצא ל-HCL עם cdktf synth --hcl ולהמשיך על Terraform" },
        { en: "Nothing; it moved to the CNCF", he: "כלום, הוא עבר ל-CNCF" }
      ],
      answer: 2,
      explain: { en: "The repo was archived read-only; the documented path is exporting to HCL. Pulumi is the common code-first alternative.", he: "ה-repo עבר ל-archive לקריאה בלבד; המסלול המתועד הוא ייצוא ל-HCL. Pulumi היא החלופה הנפוצה למי שרוצה code-first." }
    }
  ],
  related: ["cloud-iac", "iac-landscape", "staff-terraform-at-scale", "terraform-production-workflow", "cloud-managed-k8s-compare", "cloud-aws-iam-deep"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "terraform-production-workflow",
  track: "cloud",
  order: 65,
  icon: "🛠️",
  level: 3,
  minutes: 18,
  title: { en: "Terraform in Production: Remote State, PR Plans, Drift and Refactors", he: "Terraform ב-production: remote state, plan ב-PR, drift ו-refactors" },
  tldr: {
    en: "The engineer's daily loop: state in S3 with native locking (use_lockfile), KMS and versioning; one state per env/region/component; pinned modules and providers; plan in the PR, then the exact saved plan applied behind an approval using OIDC roles; policy checks on the plan JSON; a nightly plan -detailed-exitcode for drift; and refactors done with moved/import/removed blocks instead of state surgery.",
    he: "הלולאה היומיומית של המהנדס: state ב-S3 עם locking מובנה (use_lockfile), KMS ו-versioning; state נפרד לכל env, region ו-component; module-ים ו-providers נעולים לגרסה; plan ב-PR, ואז אותו plan שמור בדיוק רץ אחרי אישור עם roles של OIDC; בדיקות policy על ה-JSON של ה-plan; ריצה לילית של plan -detailed-exitcode בשביל drift; ו-refactors עם בלוקים של moved/import/removed במקום ניתוחים ב-state."
  },
  intro: {
    en: `<p>Someone runs <code>terraform apply</code> from a laptop on a Friday. The plan on their screen shows one change. The apply makes three, because a teammate merged something an hour earlier. One of the three replaces a database.</p>
<p>Terraform did what it was told. The process around it was missing: a safe place for the state, a plan that somebody approved, and a rule that only that plan may run. This lesson builds that process piece by piece, from the S3 bucket to the nightly drift check. At the end you'll be able to follow a change from a PR to production and say what stops it at each step if it's wrong.</p>`,
    he: `<p>יום שישי, ומישהו מריץ <code>terraform apply</code> מהמחשב שלו. ה-plan על המסך מראה שינוי אחד. ה-apply עושה שלושה, כי חבר צוות עשה merge שעה קודם. אחד מהשלושה מחליף database.</p>
<p>כלומר Terraform עשה מה שאמרו לו. חסר היה התהליך שסביבו: מקום בטוח ל-state, plan שמישהו אישר, וכלל שרק ה-plan הזה רץ. בשיעור הזה נבנה את התהליך חלק אחרי חלק, מה-bucket ב-S3 ועד בדיקת ה-drift הלילית. בסוף תוכל לעקוב אחרי שינוי מ-PR ועד production, ולהגיד מה עוצר אותו בכל שלב אם הוא שגוי.</p>`
  },
  analogy: {
    en: "Terraform state is the land registry for your cloud. You keep it in a fireproof safe (versioned, encrypted S3), only one clerk may write at a time (the lock), every change starts as a printed proposal everyone signs (the saved plan), and once a night an inspector walks the streets comparing houses to the registry (drift detection). Renaming a street is done by filing a moved form, not by tearing pages out with a knife (state rm).",
    he: "ה-state של Terraform הוא הטאבו של הענן שלך. מחזיקים אותו בכספת חסינת אש (S3 מוצפן עם versioning), רק פקיד אחד כותב בכל רגע (ה-lock), כל שינוי מתחיל כהצעה מודפסת שכולם חותמים עליה (ה-plan השמור), ופעם בלילה מפקח עובר ברחובות ומשווה את הבתים לרישום (זיהוי drift). שינוי שם של רחוב עושים עם טופס moved, לא קורעים דפים עם סכין (state rm)."
  },
  sections: [
    {
      h: { en: "A safe place for the state: S3 with locking, KMS and versioning", he: "מקום בטוח ל-state: S3 עם locking, KMS ו-versioning" },
      body: {
        en: `<p>The state file maps your code to the real resources. If two people write it at once, or if it's lost, Terraform no longer knows what it owns. So it moves off the laptop first, into a <em>backend</em>. The line to notice is the last one:</p>
<pre>terraform {
  required_version = "~&gt; 1.14"
  backend "s3" {
    bucket       = "tfstate-111122223333-eu-west-1"
    key          = "prod/eu-west-1/eks/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    kms_key_id   = "arn:aws:kms:eu-west-1:111122223333:key/0b7c..."
    use_lockfile = true   # lock = prod/eu-west-1/eks/terraform.tfstate.tflock
  }
}</pre>
<p><code>use_lockfile</code> creates a <code>.tflock</code> object next to the state, and S3 conditional writes allow it only if it doesn't exist yet. Two applies can't both get it. The option was experimental in Terraform 1.10 and became GA in <strong>1.11</strong>, which also deprecated the <code>dynamodb_table</code> arguments. OpenTofu has the same feature. A DynamoDB lock table is now legacy.</p>
<p>The bucket needs some care of its own. You create it once with local state, and then move that state in with <code>terraform init -migrate-state</code>. The first resource here is your undo button:</p>
<pre>resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }      # your undo button
}
resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.state.arn
    }
    bucket_key_enabled = true                             # far fewer KMS calls
  }
}
resource "aws_s3_bucket_lifecycle_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    id     = "old-versions"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration { noncurrent_days = 90 }
  }
}</pre>
<p>Versioning keeps every previous state, KMS encrypts it, and the lifecycle rule deletes old versions after 90 days.</p>
<p><strong>Still on DynamoDB?</strong> Set <code>use_lockfile = true</code> <em>next to</em> <code>dynamodb_table</code>, and Terraform takes both locks. Run <code>terraform init -reconfigure</code> everywhere, and remove <code>dynamodb_table</code> once every pipeline and laptop uses the new config. The principal needs <code>s3:GetObject</code>, <code>s3:PutObject</code> and <code>s3:DeleteObject</code> on the <code>*.tflock</code> key.</p>
<blockquote>⚠️ Production tip: restore a corrupted state from a previous version, never by editing the JSON. Run <code>aws s3api list-object-versions --prefix prod/eu-west-1/eks/</code>, download the good version, then <code>terraform state push</code>. The push refuses an older serial or a different lineage unless you add <code>-force</code>, and that is exactly the safety you want.</blockquote>
<p>The key in this example says <code>prod/eu-west-1/eks</code>. Why not one state for everything?</p>`,
        he: `<p>קובץ ה-state ממפה בין הקוד שלך למשאבים האמיתיים. אם שני אנשים כותבים אותו יחד, או אם הוא אובד, Terraform כבר לא יודע מה שייך לו. לכן קודם כול מוציאים אותו מהמחשב האישי, אל <em>backend</em>. השורה החשובה היא האחרונה:</p>
<pre>terraform {
  required_version = "~&gt; 1.14"
  backend "s3" {
    bucket       = "tfstate-111122223333-eu-west-1"
    key          = "prod/eu-west-1/eks/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    kms_key_id   = "arn:aws:kms:eu-west-1:111122223333:key/0b7c..."
    use_lockfile = true   # lock = prod/eu-west-1/eks/terraform.tfstate.tflock
  }
}</pre>
<p>ההגדרה <code>use_lockfile</code> יוצרת אובייקט <code>.tflock</code> ליד ה-state, ו-conditional writes של S3 מרשים את זה רק אם הוא עוד לא קיים. שני applies לא יכולים לתפוס אותו יחד. ההגדרה הייתה ניסיונית ב-Terraform 1.10 והפכה ל-GA בגרסה <strong>1.11</strong>, שבה גם הארגומנטים של <code>dynamodb_table</code> סומנו deprecated. ל-OpenTofu יש אותה יכולת. טבלת lock ב-DynamoDB היא היום legacy.</p>
<p>גם ה-bucket עצמו צריך טיפול. יוצרים אותו פעם אחת עם state מקומי, ואז מעבירים את ה-state פנימה עם <code>terraform init -migrate-state</code>. המשאב הראשון כאן הוא כפתור ה-undo שלך:</p>
<pre>resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }      # your undo button
}
resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.state.arn
    }
    bucket_key_enabled = true                             # far fewer KMS calls
  }
}
resource "aws_s3_bucket_lifecycle_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    id     = "old-versions"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration { noncurrent_days = 90 }
  }
}</pre>
<p>ה-versioning שומר כל state קודם, KMS מצפין אותו, וכלל ה-lifecycle מוחק גרסאות ישנות אחרי 90 יום.</p>
<p><strong>עדיין על DynamoDB?</strong> הגדר <code>use_lockfile = true</code> <em>לצד</em> <code>dynamodb_table</code>, ו-Terraform ייקח את שני ה-locks. הרץ <code>terraform init -reconfigure</code> בכל מקום, והסר את <code>dynamodb_table</code> רק כשכל ה-pipelines והמחשבים עובדים עם הקונפיגורציה החדשה. ה-principal צריך <code>s3:GetObject</code>, <code>s3:PutObject</code> ו-<code>s3:DeleteObject</code> על המפתח של <code>*.tflock</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: state פגום משחזרים מגרסה קודמת, אף פעם לא בעריכת ה-JSON. הרץ <code>aws s3api list-object-versions --prefix prod/eu-west-1/eks/</code>, הורד את הגרסה התקינה, ואז <code>terraform state push</code>. ה-push מסרב ל-serial ישן יותר או ל-lineage אחר אלא אם מוסיפים <code>-force</code>, וזו בדיוק ההגנה שאתה רוצה.</blockquote>
<p>המפתח בדוגמה הוא <code>prod/eu-west-1/eks</code>. למה לא state אחד לכול?</p>`
      }
    },
    {
      h: { en: "Small states and pinned versions", he: "states קטנים וגרסאות נעולות" },
      body: {
        en: `<p>Because whatever shares a state shares its accidents. The usual split is one state per <strong>env × region × component</strong>, and the folders mirror the keys:</p>
<pre>live/
  prod/
    eu-west-1/
      network/     key: prod/eu-west-1/network/terraform.tfstate
      eks/         key: prod/eu-west-1/eks/terraform.tfstate
      data-rds/    key: prod/eu-west-1/data-rds/terraform.tfstate
    global/
      iam/
  staging/
    eu-west-1/ ...
modules/           # or a separate repo, released with git tags</pre>
<p>A bad apply to <code>eks</code> can't touch the database. Plans stay fast, since each refresh calls the cloud API for every resource in the state. And two teams don't queue for the same lock. Split further when plans take minutes, or when unrelated teams keep blocking each other.</p>
<p>The states still need values from each other, such as a VPC ID. Pass them with data sources or SSM parameters. Avoid <code>terraform_remote_state</code>, because it needs read access to the <em>whole</em> other state, secrets included.</p>
<p>The other source of surprises is versions. In the opening story a teammate's merge changed the plan. A new module or provider release can do the same without anyone merging at all. So modules are pinned exactly, and providers get a range in the code plus an exact version in the lock file:</p>
<pre># modules: exact pins in prod, bumped by Renovate/Dependabot PRs
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "21.3.1"
}
module "baseline" {
  source = "git::https://github.com/org/tf-modules.git//baseline?ref=v3.2.1"
}

# providers: constraint in code, exact versions + hashes in the lock file
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.20" }
  }
}</pre>
<p>Upgrades then arrive as Renovate or Dependabot PRs, with a plan you can read. Commit <code>.terraform.lock.hcl</code>, and generate it for every platform your team uses, or a Mac laptop and a Linux runner will disagree on the hashes:</p>
<pre>terraform providers lock -platform=linux_amd64 -platform=darwin_arm64 -platform=windows_amd64</pre>
<p>The same code now gives the same plan everywhere. Next we make sure that this plan is what runs.</p>`,
        he: `<p>כי מי שחולק state חולק גם את התקלות שלו. החלוקה המקובלת היא state אחד לכל <strong>env × region × component</strong>, והתיקיות נראות כמו המפתחות:</p>
<pre>live/
  prod/
    eu-west-1/
      network/     key: prod/eu-west-1/network/terraform.tfstate
      eks/         key: prod/eu-west-1/eks/terraform.tfstate
      data-rds/    key: prod/eu-west-1/data-rds/terraform.tfstate
    global/
      iam/
  staging/
    eu-west-1/ ...
modules/           # or a separate repo, released with git tags</pre>
<p>apply גרוע ב-<code>eks</code> לא יכול לגעת ב-database. ה-plans נשארים מהירים, כי כל refresh קורא ל-API של הענן עבור כל משאב ב-state. ושני צוותים לא עומדים בתור לאותו lock. פצל עוד כש-plan לוקח דקות, או כשצוותים שלא קשורים זה לזה חוסמים אחד את השני.</p>
<p>ה-states עדיין צריכים ערכים זה מזה, למשל VPC ID. העבר אותם עם data sources או פרמטרים ב-SSM. הימנע מ-<code>terraform_remote_state</code>, כי הוא דורש הרשאת קריאה ל-state האחר <em>כולו</em>, כולל הסודות.</p>
<p>המקור השני להפתעות הוא גרסאות. בסיפור מהפתיחה, merge של חבר צוות שינה את ה-plan. גרסה חדשה של module או provider יכולה לעשות את אותו דבר בלי שאף אחד עשה merge. לכן modules נועלים לגרסה מדויקת, ול-providers נותנים טווח בקוד וגרסה מדויקת ב-lock file:</p>
<pre># modules: exact pins in prod, bumped by Renovate/Dependabot PRs
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "21.3.1"
}
module "baseline" {
  source = "git::https://github.com/org/tf-modules.git//baseline?ref=v3.2.1"
}

# providers: constraint in code, exact versions + hashes in the lock file
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.20" }
  }
}</pre>
<p>מעכשיו שדרוגים מגיעים כ-PRs של Renovate או Dependabot, עם plan שאפשר לקרוא. עשה commit ל-<code>.terraform.lock.hcl</code>, וייצר אותו לכל הפלטפורמות שהצוות משתמש בהן, אחרת Mac של מפתח ו-runner של Linux לא יסכימו על ה-hashes:</p>
<pre>terraform providers lock -platform=linux_amd64 -platform=darwin_arm64 -platform=windows_amd64</pre>
<p>עכשיו אותו קוד נותן אותו plan בכל מקום. נשאר לוודא שזה גם ה-plan שרץ.</p>`
      }
    },
    {
      h: { en: "What the approver saw is what gets applied", he: "מה שהמאשר ראה הוא מה שרץ" },
      body: {
        en: `<p>This is the rule that was missing on Friday. <code>terraform apply</code> without a plan file computes a new plan, and nobody has reviewed that one. So the pipeline saves the plan to a file, waits for an approval, and applies the same file. In this GitHub Actions workflow, follow <code>tfplan</code> from the first job to the second, and compare the two roles:</p>
<pre>name: tf-prod-euw1-eks
on:
  pull_request: { paths: ["live/prod/eu-west-1/eks/**"] }
  push: { branches: [main], paths: ["live/prod/eu-west-1/eks/**"] }
permissions: { id-token: write, contents: read, pull-requests: write }
concurrency: { group: tf-prod-euw1-eks, cancel-in-progress: false }
env: { DIR: live/prod/eu-west-1/eks, TF_IN_AUTOMATION: "1" }
jobs:
  plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
        with: { terraform_version: "~1.17.0", terraform_wrapper: false }
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/tf-plan    # read-only + state/lock
          aws-region: eu-west-1
      - run: terraform -chdir=$DIR init -input=false
      - run: terraform -chdir=$DIR plan -input=false -lock-timeout=5m -out=tfplan
      - run: terraform -chdir=$DIR show -json tfplan &gt; plan.json &amp;&amp; conftest test plan.json -p policy/
      - uses: actions/upload-artifact@v7
        with: { name: tfplan, path: "\${{ env.DIR }}/tfplan", retention-days: 5 }
  apply:
    if: github.event_name == 'push'
    needs: plan
    environment: prod                     # required reviewers see the plan output first
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
        with: { terraform_version: "~1.17.0" }
      - uses: aws-actions/configure-aws-credentials@v6
        with: { role-to-assume: "arn:aws:iam::111122223333:role/tf-apply-prod", aws-region: eu-west-1 }
      - uses: actions/download-artifact@v8
        with: { name: tfplan, path: "\${{ env.DIR }}" }
      - run: terraform -chdir=$DIR init -input=false &amp;&amp; terraform -chdir=$DIR apply -input=false tfplan</pre>
<p>The plan job uploads <code>tfplan</code>. The apply job stops at <code>environment: prod</code> until a required reviewer approves, then downloads the file and applies it. If the state changed in between, Terraform refuses with <em>Saved plan is stale</em>. That's a feature: Friday's story would have ended there.</p>
<p>The two IAM roles trust different things. <code>tf-plan</code> trusts <code>repo:org/infra:pull_request</code> and <code>repo:org/infra:ref:refs/heads/main</code>, and it can only read. <code>tf-apply-prod</code> trusts only <code>repo:org/infra:environment:prod</code>. The reason is that code from an unreviewed PR already runs during plan. (In repositories created after 15 July 2026, GitHub adds numeric owner and repository IDs to these strings.)</p>
<p>One warning: the plan file contains secret values in clear text, so keep artifact retention short and the repo private.</p>
<p>You don't have to build this yourself. Here is the same loop in two ready-made tools. The biggest difference is in the second row:</p>
<table>
<tr><th></th><th>GitHub Actions (DIY)</th><th>Atlantis</th><th>HCP Terraform</th></tr>
<tr><td>Where it runs</td><td>Your runners</td><td>Self-hosted server reacting to PR comments</td><td>HashiCorp-hosted or agents in your VPC</td></tr>
<tr><td>Apply timing</td><td>After merge, behind environment approval</td><td>Before merge: <code>atlantis apply</code> on an approved PR, then merge (main always reflects reality)</td><td>VCS-driven run on merge, or CLI-driven</td></tr>
<tr><td>Locking</td><td>State lock + <code>concurrency</code> group</td><td>Directory lock per PR</td><td>Workspace queue</td></tr>
<tr><td>Policy</td><td>conftest/Checkov steps</td><td>Built-in conftest policy checks</td><td>Sentinel or OPA policy sets, run tasks</td></tr>
</table>
<p>Atlantis applies <em>before</em> the merge, so <code>main</code> always describes what is really there. The other two apply after it.</p>
<p>All of them rely on a reviewer who reads the plan. After the fortieth plan of the week, nobody reads carefully.</p>`,
        he: `<p>זה הכלל שהיה חסר ביום שישי. <code>terraform apply</code> בלי קובץ plan מחשב plan חדש, ואותו אף אחד לא בדק. לכן ה-pipeline שומר את ה-plan לקובץ, מחכה לאישור, ומריץ את אותו קובץ. ב-workflow הזה של GitHub Actions, עקוב אחרי <code>tfplan</code> מה-job הראשון לשני, והשווה בין שני ה-roles:</p>
<pre>name: tf-prod-euw1-eks
on:
  pull_request: { paths: ["live/prod/eu-west-1/eks/**"] }
  push: { branches: [main], paths: ["live/prod/eu-west-1/eks/**"] }
permissions: { id-token: write, contents: read, pull-requests: write }
concurrency: { group: tf-prod-euw1-eks, cancel-in-progress: false }
env: { DIR: live/prod/eu-west-1/eks, TF_IN_AUTOMATION: "1" }
jobs:
  plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
        with: { terraform_version: "~1.17.0", terraform_wrapper: false }
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/tf-plan    # read-only + state/lock
          aws-region: eu-west-1
      - run: terraform -chdir=$DIR init -input=false
      - run: terraform -chdir=$DIR plan -input=false -lock-timeout=5m -out=tfplan
      - run: terraform -chdir=$DIR show -json tfplan &gt; plan.json &amp;&amp; conftest test plan.json -p policy/
      - uses: actions/upload-artifact@v7
        with: { name: tfplan, path: "\${{ env.DIR }}/tfplan", retention-days: 5 }
  apply:
    if: github.event_name == 'push'
    needs: plan
    environment: prod                     # required reviewers see the plan output first
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
        with: { terraform_version: "~1.17.0" }
      - uses: aws-actions/configure-aws-credentials@v6
        with: { role-to-assume: "arn:aws:iam::111122223333:role/tf-apply-prod", aws-region: eu-west-1 }
      - uses: actions/download-artifact@v8
        with: { name: tfplan, path: "\${{ env.DIR }}" }
      - run: terraform -chdir=$DIR init -input=false &amp;&amp; terraform -chdir=$DIR apply -input=false tfplan</pre>
<p>ה-job של ה-plan מעלה את <code>tfplan</code>. ה-job של ה-apply נעצר ב-<code>environment: prod</code> עד ש-reviewer מאשר, ואז מוריד את הקובץ ומריץ אותו. אם ה-state השתנה בינתיים, Terraform מסרב עם השגיאה <em>Saved plan is stale</em>. זה פיצ'ר: הסיפור של יום שישי היה נגמר כאן.</p>
<p>שני ה-IAM roles סומכים על דברים שונים. ה-role בשם <code>tf-plan</code> סומך על <code>repo:org/infra:pull_request</code> ועל <code>repo:org/infra:ref:refs/heads/main</code>, ויכול רק לקרוא. ה-role בשם <code>tf-apply-prod</code> סומך רק על <code>repo:org/infra:environment:prod</code>. הסיבה: קוד מ-PR שלא עבר review רץ כבר בזמן ה-plan. (ב-repos שנוצרו אחרי 15 ביולי 2026, GitHub מוסיף למחרוזות האלה מזהים מספריים של הבעלים ושל ה-repo.)</p>
<p>אזהרה אחת: בקובץ ה-plan יש ערכים סודיים בטקסט גלוי, אז שמור על retention קצר ל-artifact ועל repo פרטי.</p>
<p>לא חייבים לבנות את זה לבד. הנה אותה לולאה בשני כלים מוכנים. ההבדל הכי גדול נמצא בשורה השנייה:</p>
<table>
<tr><th></th><th>GitHub Actions (DIY)</th><th>Atlantis</th><th>HCP Terraform</th></tr>
<tr><td>איפה זה רץ</td><td>ה-runners שלך</td><td>שרת self-hosted שמגיב להערות ב-PR</td><td>אצל HashiCorp, או agents ב-VPC שלך</td></tr>
<tr><td>מתי ה-apply</td><td>אחרי merge, מאחורי אישור של environment</td><td>לפני merge: <code>atlantis apply</code> על PR מאושר ואז merge (ה-main תמיד משקף את המציאות)</td><td>Run שמופעל מ-VCS ב-merge, או מה-CLI</td></tr>
<tr><td>Locking</td><td>State lock + קבוצת <code>concurrency</code></td><td>נעילת תיקייה לכל PR</td><td>תור של workspace</td></tr>
<tr><td>Policy</td><td>שלבים של conftest/Checkov</td><td>בדיקות conftest מובנות</td><td>Sentinel או OPA policy sets, run tasks</td></tr>
</table>
<p>רק Atlantis מריץ apply <em>לפני</em> ה-merge, ולכן ה-<code>main</code> תמיד מתאר את מה שבאמת קיים. שני האחרים מריצים אותו אחרי.</p>
<p>כולם נשענים על reviewer שקורא את ה-plan. אחרי ה-plan הארבעים של השבוע, אף אחד לא קורא בעיון.</p>`
      }
    },
    {
      h: { en: "Let a machine read every plan: policy as code", he: "שמכונה תקרא כל plan: policy as code" },
      body: {
        en: `<p>So write down what must never pass, and check it in the pipeline. There are two kinds of checks. Static scanners read your <code>.tf</code> files and can answer in the first seconds of a PR. Plan-based checks read the output of <code>terraform show -json</code>, where module internals and computed values are already resolved. Use both.</p>
<p>Here are two plan-based rules in Rego, the language of Open Policy Agent, run by a tool called conftest. The first one looks for the word <code>delete</code> in the planned actions:</p>
<pre># policy/terraform.rego  (conftest, Rego v1 syntax)
package main
import rego.v1

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type in {"aws_db_instance", "aws_s3_bucket", "aws_kms_key"}
  "delete" in rc.change.actions
  msg := sprintf("%s would be destroyed; needs the break-glass label", [rc.address])
}

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type == "aws_vpc_security_group_ingress_rule"
  rc.change.after.cidr_ipv4 == "0.0.0.0/0"
  rc.change.after.from_port == 22
  msg := sprintf("%s opens SSH to the internet", [rc.address])
}</pre>
<p>A replace is caught too, because in the plan it's written as <code>["delete","create"]</code>. That matters: "change the subnet of the RDS instance" can mean a new, empty database. The second rule blocks SSH from the whole internet.</p>
<p>These commands run your rules, and then ready-made ones:</p>
<pre>conftest test plan.json -p policy/                         # your org rules (Rego)
checkov -f plan.json --framework terraform_plan            # built-in checks on the plan
trivy config --severity HIGH,CRITICAL live/prod/            # tfsec's engine now lives in Trivy</pre>
<p>On HCP Terraform you get <strong>Sentinel</strong>, HashiCorp's policy language with advisory, soft-mandatory and hard-mandatory levels, or OPA policy sets.</p>
<p>Everything that goes through the pipeline is now checked. What about changes that don't go through it?</p>`,
        he: `<p>לכן כותבים מה אסור שיעבור, ובודקים את זה ב-pipeline. יש שני סוגי בדיקות. סורקים סטטיים קוראים את קבצי ה-<code>.tf</code> ויכולים לענות בשניות הראשונות של ה-PR. בדיקות מבוססות plan קוראות את הפלט של <code>terraform show -json</code>, שבו הפנים של ה-modules והערכים המחושבים כבר פתורים. השתמש בשתיהן.</p>
<p>הנה שני כללים מבוססי plan ב-Rego, השפה של Open Policy Agent, שמריץ אותם כלי בשם conftest. הראשון מחפש את המילה <code>delete</code> בפעולות המתוכננות:</p>
<pre># policy/terraform.rego  (conftest, Rego v1 syntax)
package main
import rego.v1

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type in {"aws_db_instance", "aws_s3_bucket", "aws_kms_key"}
  "delete" in rc.change.actions
  msg := sprintf("%s would be destroyed; needs the break-glass label", [rc.address])
}

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type == "aws_vpc_security_group_ingress_rule"
  rc.change.after.cidr_ipv4 == "0.0.0.0/0"
  rc.change.after.from_port == 22
  msg := sprintf("%s opens SSH to the internet", [rc.address])
}</pre>
<p>גם replace נתפס, כי ב-plan הוא כתוב <code>["delete","create"]</code>. זה חשוב: "לשנות את ה-subnet של ה-RDS" יכול להיגמר ב-database חדש וריק. הכלל השני חוסם SSH מכל האינטרנט.</p>
<p>הפקודות האלה מריצות את הכללים שלך, ואחריהם כללים מוכנים:</p>
<pre>conftest test plan.json -p policy/                         # your org rules (Rego)
checkov -f plan.json --framework terraform_plan            # built-in checks on the plan
trivy config --severity HIGH,CRITICAL live/prod/            # tfsec's engine now lives in Trivy</pre>
<p>ב-HCP Terraform מקבלים <strong>Sentinel</strong>, שפת ה-policy של HashiCorp עם רמות advisory, soft-mandatory ו-hard-mandatory, או OPA policy sets.</p>
<p>כל מה שעובר ב-pipeline נבדק עכשיו. ומה עם שינויים שלא עוברים בו?</p>`
      }
    },
    {
      h: { en: "Drift, and refactoring without state surgery", he: "drift, ו-refactoring בלי ניתוחים ב-state" },
      body: {
        en: `<p>Somebody opens a port in the console during an incident and forgets about it. That's <em>drift</em>: reality no longer matches the state. <code>terraform plan -detailed-exitcode</code> can detect it, because it returns <strong>0</strong> for no changes, <strong>1</strong> for an error and <strong>2</strong> when there are changes. A scheduled job on <code>main</code> turns the 2 into an alert:</p>
<pre>on: { schedule: [ { cron: "0 5 * * 1-5" } ] }
...
      - id: drift
        run: |
          set +e
          terraform -chdir=$DIR plan -detailed-exitcode -lock=false -input=false -refresh-only &gt; drift.txt
          code=$?
          [ $code -eq 1 ] &amp;&amp; exit 1
          [ $code -eq 2 ] &amp;&amp; echo "drift=true" &gt;&gt; "$GITHUB_OUTPUT"
          exit 0</pre>
<p><code>-refresh-only</code> separates changes made outside Terraform from code that hasn't been applied yet. <code>-lock=false</code> keeps this read-only scan from blocking a real apply.</p>
<p>The opposite case is code that changes while reality should stay. Move a bucket into a module, and Terraform plans to destroy the old address and create the new one. People used to fix this by hand with <code>terraform state mv</code>. <strong>Use blocks instead.</strong> They're reviewed, they run in the pipeline, and they also work for everyone who uses your module:</p>
<pre>moved {                                   # 1.1+: rename or move into a module, no destroy
  from = aws_s3_bucket.logs
  to   = module.logging.aws_s3_bucket.this
}

import {                                  # 1.5+; for_each in import since 1.7
  for_each = var.legacy_buckets           # { reports = "legacy-reports-2019", ... }
  to       = aws_s3_bucket.legacy[each.key]
  id       = each.value
}

removed {                                 # 1.7+: stop managing, keep the resource
  from = aws_db_instance.old_reporting
  lifecycle { destroy = false }
}</pre>
<p><code>moved</code> renames without destroying, <code>import</code> adopts something that exists, and <code>removed</code> stops managing it but leaves it running. For import targets that have no resource block yet, <code>terraform plan -generate-config-out=generated.tf</code> writes the HCL. The CLI commands (<code>terraform state mv</code>, <code>state rm</code>) are the emergency path: run <code>terraform state pull &gt; backup.tfstate</code> first, while nobody else can apply.</p>
<p>One more refactoring trap hides in lists. With <code>count</code> over <code>["a","b","c"]</code>, removing <code>"a"</code> shifts <code>[1]</code>→<code>[0]</code>, and Terraform updates or recreates two resources you didn't touch. <code>for_each</code> over a map or set gives each instance a stable name. The keys must be known at plan time. If you see <em>"The for_each value depends on resource attributes that cannot be determined until apply"</em>, you used something like a generated ID as a key. Use names that you control.</p>
<p>Two things are left that come up a few times a year.</p>`,
        he: `<p>מישהו פותח פורט ב-console בזמן תקלה ושוכח מזה. זה <em>drift</em>: המציאות כבר לא מתאימה ל-state. הפקודה <code>terraform plan -detailed-exitcode</code> יכולה לזהות אותו, כי היא מחזירה <strong>0</strong> כשאין שינויים, <strong>1</strong> בשגיאה ו-<strong>2</strong> כשיש שינויים. job מתוזמן על <code>main</code> הופך את ה-2 להתראה:</p>
<pre>on: { schedule: [ { cron: "0 5 * * 1-5" } ] }
...
      - id: drift
        run: |
          set +e
          terraform -chdir=$DIR plan -detailed-exitcode -lock=false -input=false -refresh-only &gt; drift.txt
          code=$?
          [ $code -eq 1 ] &amp;&amp; exit 1
          [ $code -eq 2 ] &amp;&amp; echo "drift=true" &gt;&gt; "$GITHUB_OUTPUT"
          exit 0</pre>
<p>הדגל <code>-refresh-only</code> מפריד בין שינויים שנעשו מחוץ ל-Terraform לבין קוד שעוד לא הוחל. הדגל <code>-lock=false</code> מונע מהסריקה, שרק קוראת, לחסום apply אמיתי.</p>
<p>המקרה ההפוך הוא קוד שמשתנה כשהמציאות צריכה להישאר. העבר bucket לתוך module, ו-Terraform יתכנן למחוק את הכתובת הישנה וליצור את החדשה. פעם תיקנו את זה ידנית עם <code>terraform state mv</code>. <strong>השתמש בבלוקים במקום.</strong> הם עוברים review, רצים ב-pipeline, ועובדים גם אצל כל מי שמשתמש ב-module שלך:</p>
<pre>moved {                                   # 1.1+: rename or move into a module, no destroy
  from = aws_s3_bucket.logs
  to   = module.logging.aws_s3_bucket.this
}

import {                                  # 1.5+; for_each in import since 1.7
  for_each = var.legacy_buckets           # { reports = "legacy-reports-2019", ... }
  to       = aws_s3_bucket.legacy[each.key]
  id       = each.value
}

removed {                                 # 1.7+: stop managing, keep the resource
  from = aws_db_instance.old_reporting
  lifecycle { destroy = false }
}</pre>
<p>הבלוק <code>moved</code> משנה שם בלי למחוק, <code>import</code> מאמץ משהו קיים, ו-<code>removed</code> מפסיק לנהל אותו אבל משאיר אותו רץ. אם ליעד של import עוד אין בלוק resource, הפקודה <code>terraform plan -generate-config-out=generated.tf</code> כותבת את ה-HCL. פקודות ה-CLI (<code>terraform state mv</code>, <code>state rm</code>) הן מסלול החירום: קודם מריצים <code>terraform state pull &gt; backup.tfstate</code>, כשאף אחד אחר לא יכול להריץ apply.</p>
<p>עוד מלכודת refactoring מתחבאת ברשימות. עם <code>count</code> על <code>["a","b","c"]</code>, הסרה של <code>"a"</code> מזיזה את <code>[1]</code> ל-<code>[0]</code>, ו-Terraform מעדכן או יוצר מחדש שני משאבים שלא נגעת בהם. עם <code>for_each</code> על map או set, לכל instance יש שם יציב. המפתחות חייבים להיות ידועים בזמן ה-plan. אם קיבלת את השגיאה <em>"The for_each value depends on resource attributes that cannot be determined until apply"</em>, השתמשת כמפתח במשהו כמו ID שנוצר בזמן ריצה. השתמש בשמות שאתה שולט בהם.</p>
<p>נשארו שני דברים שפוגשים כמה פעמים בשנה.</p>`
      }
    },
    {
      h: { en: "A few times a year: provider upgrades, and do you need Terragrunt?", he: "כמה פעמים בשנה: שדרוג providers, והאם צריך Terragrunt" },
      body: {
        en: `<p><strong>A provider major</strong> is breaking by definition. AWS provider 6.0 (2025), for example, added a <code>region</code> argument to each resource, so that one provider block can manage several regions without aliases, and it removed arguments that had been deprecated for a long time. The safe loop has five steps:</p>
<ol>
<li>Read the upgrade guide.</li>
<li>Raise the constraint in <em>one</em> state.</li>
<li>Run <code>terraform init -upgrade</code>.</li>
<li>Check that the plan is empty, or shows only changes you expected.</li>
<li>Continue env by env, and commit the lock file each time.</li>
</ol>
<p>Pin Terraform itself with <code>required_version</code> too, and use the same version in CI and on laptops (mise or tfenv), because a newer CLI may upgrade the state format.</p>
<p><strong>Terragrunt</strong> answers a cost of our own design: many small states repeat the same backend block. It's a thin wrapper with one root file that generates the block for each directory. Notice how the <code>key</code> is built:</p>
<pre># root.hcl
remote_state {
  backend  = "s3"
  generate = { path = "backend.tf", if_exists = "overwrite" }
  config = {
    bucket       = "tfstate-111122223333-eu-west-1"
    key          = "\${path_relative_to_include()}/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}</pre>
<p>The folder path becomes the state key, so nobody can copy a wrong one. <code>dependency</code> blocks pass outputs between states (with <code>mock_outputs</code> for plans), and <code>terragrunt run --all plan</code> walks the tree in dependency order. Older versions spelled it <code>run-all</code>.</p>
<p>It's also one more tool to pin, and <code>run --all apply</code> has a giant blast radius. Keep it for plans, and apply one directory at a time in prod. OpenTofu closed part of the gap natively, with early variable evaluation (variables in backend and module source) and client-side state encryption.</p>
<p>Now replay that Friday. The laptop has no role that can apply. The change goes through a PR, the plan shows a <code>delete</code> on a database resource, conftest fails, and a stale plan would be refused anyway. What to remember: apply only the plan that was approved, keep states small, and change addresses with blocks, not by hand. When many teams share this setup, continue to <a href="#/lesson/staff-terraform-at-scale">Terraform at scale</a>. The pipeline side is covered in <a href="#/lesson/cicd-github-actions">GitHub Actions</a>.</p>`,
        he: `<p><strong>major של provider</strong> שובר דברים מעצם הגדרתו. למשל, AWS provider 6.0 (2025) הוסיף ארגומנט <code>region</code> לכל משאב, כך שבלוק provider אחד מנהל כמה regions בלי aliases, והסיר ארגומנטים שהיו deprecated הרבה זמן. הלולאה הבטוחה היא חמישה צעדים:</p>
<ol>
<li>קרא את ה-upgrade guide.</li>
<li>העלה את ה-constraint ב-state <em>אחד</em>.</li>
<li>הרץ <code>terraform init -upgrade</code>.</li>
<li>ודא שה-plan ריק, או מראה רק שינויים שציפית להם.</li>
<li>המשך env אחרי env, ועשה commit ל-lock file בכל פעם.</li>
</ol>
<p>נעל גם את Terraform עצמו עם <code>required_version</code>, והשתמש באותה גרסה ב-CI ובמחשבים (mise או tfenv), כי CLI חדש יותר עלול לשדרג את פורמט ה-state.</p>
<p><strong>Terragrunt</strong> עונה על מחיר של התכנון שלנו: הרבה states קטנים חוזרים על אותו בלוק backend. הוא wrapper דק עם קובץ root אחד שמייצר את הבלוק לכל תיקייה. שים לב איך ה-<code>key</code> נבנה:</p>
<pre># root.hcl
remote_state {
  backend  = "s3"
  generate = { path = "backend.tf", if_exists = "overwrite" }
  config = {
    bucket       = "tfstate-111122223333-eu-west-1"
    key          = "\${path_relative_to_include()}/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}</pre>
<p>נתיב התיקייה הופך למפתח של ה-state, ולכן אף אחד לא יכול להעתיק מפתח שגוי. בלוקים של <code>dependency</code> מעבירים outputs בין states (עם <code>mock_outputs</code> בשביל plans), והפקודה <code>terragrunt run --all plan</code> עוברת על העץ לפי סדר התלויות. בגרסאות ישנות קראו לזה <code>run-all</code>.</p>
<p>הוא גם עוד כלי שצריך לנעול לגרסה, ול-<code>run --all apply</code> יש blast radius ענק. השאר אותו ל-plans, וב-prod הרץ apply לתיקייה אחת בכל פעם. OpenTofu סגר חלק מהפער בעצמו, עם early variable evaluation (משתנים ב-backend וב-source של module) ועם הצפנת state בצד הלקוח.</p>
<p>עכשיו הרץ שוב את יום שישי ההוא. למחשב האישי אין role שיכול להריץ apply. השינוי עובר ב-PR, ה-plan מראה <code>delete</code> על משאב של database, conftest נכשל, ו-plan שהתיישן היה נדחה בכל מקרה. מה לזכור: הרץ רק את ה-plan שאושר, שמור על states קטנים, ושנה כתובות עם בלוקים ולא ידנית. כשהרבה צוותים חולקים את המבנה הזה, המשך אל השיעור על <a href="#/lesson/staff-terraform-at-scale">Terraform בסקייל</a>. הצד של ה-pipeline מוסבר בשיעור על <a href="#/lesson/cicd-github-actions">GitHub Actions</a>.</p>`
      }
    }
  ],
  diagram: "PR opened -> fmt/validate/tflint/trivy -> plan -out=tfplan (role tf-plan) -> show -json | conftest -> comment plan\nmerge -> plan -out=tfplan -> [env 'prod' approval] -> apply tfplan (role tf-apply-prod)\nnightly -> plan -refresh-only -detailed-exitcode -> exit 2 => drift alert\nstate: s3://tfstate/<env>/<region>/<component>/terraform.tfstate  (+ .tflock, KMS, versioning)",
  handsOn: [
    { cmd: "terraform init -reconfigure && terraform plan -lock-timeout=5m -out=tfplan", what: { en: "Re-initialise after switching the backend to use_lockfile, then plan while waiting up to 5 minutes for a held lock. Watch for a .tflock object appearing next to the state key during the plan.", he: "אתחול מחדש אחרי שהעברת את ה-backend ל-use_lockfile, ואז plan שמחכה עד 5 דקות ל-lock תפוס. תסתכל איך אובייקט .tflock מופיע ליד מפתח ה-state בזמן ה-plan." } },
    { cmd: "terraform plan -detailed-exitcode -refresh-only; echo \"exit=$?\"", what: { en: "Drift check: 0 means reality matches state, 2 means something changed outside Terraform, 1 is an error.", he: "בדיקת drift: 0 אומר שהמציאות תואמת ל-state, 2 אומר שמשהו השתנה מחוץ ל-Terraform, ו-1 זו שגיאה." } },
    { cmd: "terraform show -json tfplan | jq -r '.resource_changes[] | select(.change.actions | index(\"delete\")) | .address'", what: { en: "List every address the plan will destroy, including replacements. Make this a required review step.", he: "מציג כל כתובת שה-plan עומד למחוק, כולל replacements. תהפוך את זה לשלב review חובה." } },
    { cmd: "terraform plan -generate-config-out=generated.tf", what: { en: "With import blocks in place, let Terraform write the resource HCL for you; clean it up, then plan again until it shows only imports.", he: "כשבלוקי import במקום, Terraform כותב בשבילך את ה-HCL של המשאבים. תנקה אותו ותריץ plan שוב עד שמופיעים רק imports." } },
    { cmd: "terraform providers lock -platform=linux_amd64 -platform=darwin_arm64", what: { en: "Record provider hashes for CI and Mac laptops in .terraform.lock.hcl so init never fails with a checksum mismatch.", he: "רושם hashes של providers ל-CI ול-Mac ב-.terraform.lock.hcl, כדי ש-init לא ייכשל על checksum mismatch." } }
  ],
  mnemonic: {
    en: "LOCK, PIN, PLAN, PROVE, PATROL, MOVE: native lock in S3, pin modules and providers, apply the saved plan, prove it with policy, patrol for drift nightly, move with blocks not knives.",
    he: "נעל, קבע, תכנן, הוכח, סייר, הזז: lock מובנה ב-S3, נעילת גרסאות, apply ל-plan השמור, הוכחה עם policy, סיור drift לילי, והזזה עם בלוקים ולא עם סכין."
  },
  pitfalls: [
    { en: "Running apply without the saved plan file in CI. Terraform computes a fresh plan nobody reviewed; if a teammate merged in between, you apply their change unreviewed.", he: "להריץ apply ב-CI בלי קובץ ה-plan השמור. Terraform מחשב plan חדש שאף אחד לא בדק, ואם חבר צוות עשה merge בינתיים, אתה מחיל את השינוי שלו בלי review." },
    { en: "Giving the PR plan role write access to everything. PR code is attacker-controllable (an external data source or a malicious provider can run commands during plan); the plan role should be read-only plus state and lock access.", he: "לתת ל-role של ה-plan ב-PR הרשאות כתיבה להכל. קוד ב-PR יכול להיות בשליטת תוקף (external data source או provider זדוני מריצים פקודות כבר בזמן plan). ה-role של ה-plan צריך להיות read-only, ועוד גישה ל-state ול-lock." },
    { en: "Using count for things identified by name. Removing one item from the middle of the list renumbers the rest and recreates them; use for_each with stable keys.", he: "להשתמש ב-count לדברים שמזוהים בשם. הסרת פריט אחד מאמצע הרשימה ממספרת מחדש את השאר ויוצרת אותם מחדש. תשתמש ב-for_each עם מפתחות יציבים." },
    { en: "Doing terraform state rm to 'fix' a plan and forgetting the resource still exists. The next run tries to create it again and fails on a name conflict, or creates a duplicate that costs money; prefer removed blocks with destroy = false.", he: "להריץ terraform state rm כדי 'לתקן' plan ולשכוח שהמשאב עדיין קיים. ההרצה הבאה תנסה ליצור אותו שוב ותיכשל על התנגשות שמות, או תיצור כפיל שעולה כסף. עדיף בלוק removed עם destroy = false." }
  ],
  interview: [
    {
      q: { en: "Walk me through how a Terraform change gets to production in your pipeline.", he: "תסביר לי איך שינוי ב-Terraform מגיע ל-production ב-pipeline שלך." },
      a: { en: "PR touches one state directory. CI runs fmt, validate, tflint and Trivy, then plan with a read-only OIDC role and posts the plan to the PR; conftest checks the plan JSON for deletes of stateful resources and open ingress. After review and merge, the pipeline plans again on main, uploads the plan as an artifact, waits on the prod environment's required reviewers, then applies that exact file with an apply role whose trust policy only allows the prod environment subject. A stale plan fails safely. A nightly refresh-only plan with -detailed-exitcode alerts on drift.", he: "ה-PR נוגע בתיקיית state אחת. ה-CI מריץ fmt, validate, tflint ו-Trivy, ואחר כך plan עם role של OIDC שהוא read-only, ומפרסם את ה-plan ב-PR. conftest בודק את ה-JSON של ה-plan: מחיקות של משאבים עם state ו-ingress פתוח. אחרי review ו-merge, ה-pipeline מריץ plan שוב על main, מעלה אותו כ-artifact, ומחכה ל-required reviewers של environment ה-prod. אז הוא מריץ apply על אותו קובץ בדיוק, עם role שה-trust policy שלו מאשר רק את ה-subject של environment ה-prod. plan שהתיישן נכשל בצורה בטוחה. ובלילה, plan במצב refresh-only עם -detailed-exitcode מתריע על drift." }
    },
    {
      q: { en: "You need to move 40 resources from the root module into a new child module. How do you do it without downtime?", he: "צריך להעביר 40 משאבים מה-root module ל-child module חדש. איך עושים את זה בלי downtime?" },
      a: { en: "Add moved blocks from each old address to the new module address in the same PR as the code move. The plan must show only moves and zero creates or destroys; I make that a policy check. Moved blocks stay in the code for a few releases so other environments and module consumers pick them up. No state mv by hand, because that is invisible to review and has to be repeated per environment.", he: "מוסיפים בלוקים של moved מכל כתובת ישנה לכתובת החדשה ב-module, באותו PR שמזיז את הקוד. ה-plan חייב להראות רק moves, ואפס creates או destroys, ואני הופך את זה לבדיקת policy. בלוקי ה-moved נשארים בקוד כמה releases, כדי שסביבות אחרות וצרכני ה-module יקלטו אותם. בלי state mv ידני, כי הוא לא נראה ב-review וצריך לחזור עליו בכל סביבה." }
    },
    {
      q: { en: "Why is DynamoDB state locking considered legacy now, and how do you migrate?", he: "למה locking של state עם DynamoDB נחשב היום legacy, ואיך עוברים?" },
      a: { en: "Since Terraform 1.11 the S3 backend's use_lockfile is GA and the DynamoDB arguments are deprecated; S3 conditional writes make a .tflock object an atomic lock, so one less resource and IAM surface. Migrate by enabling use_lockfile alongside dynamodb_table (both locks are taken), re-init every consumer, then drop dynamodb_table and later delete the table.", he: "מאז Terraform 1.11 האפשרות use_lockfile ב-backend של S3 היא GA, והארגומנטים של DynamoDB סומנו deprecated. ה-conditional writes של S3 הופכים אובייקט .tflock ל-lock אטומי, אז יש משאב אחד פחות ומשטח IAM קטן יותר. עוברים כך: מפעילים use_lockfile לצד dynamodb_table (שני ה-locks נלקחים), מריצים init מחדש אצל כל הצרכנים, מסירים את dynamodb_table, ובהמשך מוחקים את הטבלה." }
    }
  ],
  quiz: [
    {
      q: { en: "terraform plan -detailed-exitcode returns 2. What does it mean?", he: "הפקודה terraform plan -detailed-exitcode מחזירה 2. מה זה אומר?" },
      options: [
        { en: "An error occurred", he: "קרתה שגיאה" },
        { en: "The plan succeeded and there are changes", he: "ה-plan הצליח ויש שינויים" },
        { en: "The state is locked", he: "ה-state נעול" },
        { en: "Two resources will be destroyed", he: "שני משאבים יימחקו" }
      ],
      answer: 1,
      explain: { en: "0 = no changes, 1 = error, 2 = success with a non-empty diff. That is the signal drift jobs use.", he: "0 = אין שינויים, 1 = שגיאה, 2 = הצלחה עם diff לא ריק. זה הסימן שבו משתמשים ה-jobs של ה-drift." }
    },
    {
      q: { en: "Which Terraform version made S3-native locking (use_lockfile) generally available?", he: "באיזו גרסה של Terraform ה-locking המובנה ב-S3 (use_lockfile) הפך ל-GA?" },
      options: [
        { en: "1.5", he: "1.5" },
        { en: "1.7", he: "1.7" },
        { en: "1.11", he: "1.11" },
        { en: "It is still experimental", he: "הוא עדיין ניסיוני" }
      ],
      answer: 2,
      explain: { en: "Experimental in 1.10, GA in 1.11 along with the deprecation of the DynamoDB arguments.", he: "ניסיוני ב-1.10, ו-GA ב-1.11 יחד עם ה-deprecation של הארגומנטים של DynamoDB." }
    },
    {
      q: { en: "You want Terraform to stop managing an RDS instance but keep it running. What is the reviewable way?", he: "אתה רוצה ש-Terraform יפסיק לנהל instance של RDS אבל ישאיר אותו רץ. מה הדרך שעוברת review?" },
      options: [
        { en: "Delete the resource block", he: "למחוק את בלוק ה-resource" },
        { en: "A removed block with lifecycle { destroy = false }", he: "בלוק removed עם lifecycle { destroy = false }" },
        { en: "A moved block to null", he: "בלוק moved ל-null" },
        { en: "terraform taint", he: "terraform taint" }
      ],
      answer: 1,
      explain: { en: "Deleting the block plans a destroy. removed with destroy = false (1.7+) drops it from state through a normal PR; state rm does the same invisibly.", he: "מחיקת הבלוק מתכננת destroy. בלוק removed עם destroy = false (מגרסה 1.7) מוציא אותו מה-state דרך PR רגיל. state rm עושה אותו דבר, אבל בלי שאף אחד רואה." }
    },
    {
      q: { en: "Why should the PR plan job use a different IAM role from the apply job?", he: "למה ה-job של ה-plan ב-PR צריך IAM role שונה מה-job של ה-apply?" },
      options: [
        { en: "Plan is slower with admin rights", he: "Plan איטי יותר עם הרשאות admin" },
        { en: "Terraform refuses to plan and apply with the same role", he: "Terraform מסרב להריץ plan ו-apply עם אותו role" },
        { en: "Unreviewed PR code runs during plan, so that role must not be able to change infrastructure", he: "קוד PR שלא עבר review רץ בזמן ה-plan, אז ה-role הזה לא אמור להיות מסוגל לשנות תשתית" },
        { en: "To save on STS costs", he: "כדי לחסוך בעלויות STS" }
      ],
      answer: 2,
      explain: { en: "Providers and data sources execute during plan. Restrict the plan role to read plus state/lock, and trust the apply role only for the protected environment's OIDC subject.", he: "Providers ו-data sources רצים כבר בזמן ה-plan. תגביל את ה-role של ה-plan לקריאה ועוד state ו-lock, ותגדיר שה-role של ה-apply סומך רק על ה-subject של ה-OIDC של ה-environment המוגן." }
    }
  ],
  related: ["staff-terraform-at-scale", "cloud-iac", "iac-landscape", "iac-side-by-side", "cicd-github-actions", "cloud-aws-iam-deep"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cicd-aws-eks-pipeline",
  track: "cloud",
  order: 66,
  icon: "🚚",
  level: 3,
  minutes: 18,
  title: { en: "CI/CD to EKS End to End: GitHub Actions, ECR and GitOps", he: "CI/CD ל-EKS מקצה לקצה: GitHub Actions, ECR ו-GitOps" },
  tldr: {
    en: "Build once, identify the image by its digest forever: PR checks → buildx with cache → push to an immutable ECR repo → scan → cosign signature + SBOM, all with a short-lived OIDC role whose trust policy pins the exact repo and branch. CI then commits the digest to a GitOps repo; Argo CD syncs, Argo Rollouts canaries with Prometheus analysis, and promotion to staging and prod is a Git change that copies the same digest, never a rebuild.",
    he: "בונים פעם אחת, ומזהים את ה-image לפי ה-digest שלו לתמיד: בדיקות PR, אחר כך buildx עם cache, push ל-repo של ECR עם tags שאי אפשר לשנות, סריקה, חתימה עם cosign ו-SBOM. הכל עם role קצר-חיים של OIDC, שה-trust policy שלו נועל את ה-repo וה-branch המדויקים. אחר כך ה-CI עושה commit של ה-digest ל-repo של GitOps. Argo CD מסנכרן, Argo Rollouts מריץ canary עם analysis מול Prometheus, וקידום ל-staging ול-prod הוא שינוי ב-Git שמעתיק את אותו digest. אף פעם לא build מחדש."
  },
  intro: {
    en: `<p>Staging is green, production is broken, and both run <code>web:1.4.0</code>. After an hour somebody compares the images and finds that they aren't the same. Production was built again from the same commit, a day later, and picked up a newer base image. Nobody deployed a bug. They deployed something that nobody had tested.</p>
<p>In this lesson we build a pipeline in which that can't happen: an image is built once, gets an identity that never changes, and the same bytes travel from a merge to an EKS cluster. On the way we'll remove the AWS keys from GitHub and the cluster password from CI, and let a canary decide if the release is good. By the end you'll be able to point at each hand-off and say who trusts whom.</p>`,
    he: `<p>סביבת ה-staging ירוקה, production שבור, ושניהם מריצים <code>web:1.4.0</code>. אחרי שעה מישהו משווה את ה-images ומגלה שהם לא זהים. ה-image של production נבנה שוב מאותו commit, יום אחר כך, ומשך base image חדש יותר. אף אחד לא פרס באג. פרסו משהו שאף אחד לא בדק.</p>
<p>בשיעור הזה נבנה pipeline שבו זה לא יכול לקרות: image נבנה פעם אחת, מקבל זהות שאף פעם לא משתנה, ואותם bytes עוברים מ-merge ועד cluster של EKS. בדרך נוציא את המפתחות של AWS מ-GitHub ואת הסיסמה של ה-cluster מה-CI, וניתן לקנרית להחליט אם הגרסה טובה. בסוף תוכל להצביע על כל העברה בדרך ולהגיד מי סומך על מי.</p>`
  },
  analogy: {
    en: "A pharmaceutical batch. It is produced once, gets a serial number nobody can reprint (the digest), passes lab tests (scan), gets a tamper-proof seal from a licensed factory (cosign with the workflow's identity) and an ingredients list (SBOM). Pharmacies do not remanufacture it; they order that serial number (promotion by digest), and a small first shipment goes to a few stores before the national rollout (canary).",
    he: "אצווה של תרופה. היא מיוצרת פעם אחת, מקבלת מספר סידורי שאי אפשר להדפיס מחדש (ה-digest), עוברת בדיקות מעבדה (סריקה), מקבלת חותם שאי אפשר לזייף ממפעל מורשה (cosign עם ה-identity של ה-workflow), ורשימת רכיבים (SBOM). בתי מרקחת לא מייצרים אותה מחדש. הם מזמינים את המספר הסידורי הזה (קידום לפי digest), ומשלוח ראשון וקטן יוצא לכמה סניפים לפני ההפצה הארצית (canary)."
  },
  sections: [
    {
      h: { en: "Two repos, two loops, and what runs on the PR", he: "שני repos, שתי לולאות, ומה רץ על ה-PR" },
      body: {
        en: `<p>The design starts with a split. The <strong>app repo</strong> produces a signed image and says "this digest is ready". A <em>digest</em> is the hash of the image's content, so it can't point at anything else. The <strong>GitOps repo</strong> says "this digest runs in this environment", and Argo CD makes the cluster match. CI never holds cluster credentials. It only needs to push to ECR and to write to one path in the GitOps repo.</p>
<p>Before a merge, the PR checks have to be fast and must not push anything. Run them on <code>pull_request</code>, never on <code>pull_request_target</code> for untrusted forks, because that one runs with your repo's secrets. Notice <code>push: false</code> in the build:</p>
<pre>jobs:
  pr:
    runs-on: ubuntu-latest
    permissions: { contents: read }
    steps:
      - uses: actions/checkout@v7
      - run: make lint test                                  # unit tests, linters
      - run: hadolint Dockerfile
      - uses: docker/setup-buildx-action@v4
      - uses: docker/build-push-action@v7
        with: { push: false, load: true, tags: "web:pr", cache-from: "type=gha" }
      - run: trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed web:pr
      - run: helm template chart/ -f chart/values-prod.yaml | kubeconform -strict -summary</pre>
<p>The code is tested, the image is built and scanned, and the Helm chart is checked against the Kubernetes schemas, all without leaving the runner. Mark these jobs as <em>required status checks</em> in the branch ruleset, so nothing merges red.</p>
<p>After the merge we build the image that will really ship.</p>`,
        he: `<p>התכנון מתחיל בהפרדה. ה-<strong>repo של האפליקציה</strong> מייצר image חתום ואומר "ה-digest הזה מוכן". <em>digest</em> הוא ה-hash של תוכן ה-image, ולכן הוא לא יכול להצביע על שום דבר אחר. ה-<strong>repo של GitOps</strong> אומר "ה-digest הזה רץ בסביבה הזאת", ו-Argo CD דואג שה-cluster יתאים. ל-CI אין אף פעם credentials ל-cluster. הוא צריך רק לעשות push ל-ECR ולכתוב לנתיב אחד ב-repo של GitOps.</p>
<p>לפני merge, בדיקות ה-PR צריכות להיות מהירות, ואסור להן לעשות push לשום דבר. הרץ אותן על <code>pull_request</code>, ואף פעם לא על <code>pull_request_target</code> בשביל forks לא מוכרים, כי הוא רץ עם ה-secrets של ה-repo שלך. שים לב ל-<code>push: false</code> ב-build:</p>
<pre>jobs:
  pr:
    runs-on: ubuntu-latest
    permissions: { contents: read }
    steps:
      - uses: actions/checkout@v7
      - run: make lint test                                  # unit tests, linters
      - run: hadolint Dockerfile
      - uses: docker/setup-buildx-action@v4
      - uses: docker/build-push-action@v7
        with: { push: false, load: true, tags: "web:pr", cache-from: "type=gha" }
      - run: trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed web:pr
      - run: helm template chart/ -f chart/values-prod.yaml | kubeconform -strict -summary</pre>
<p>הקוד נבדק, ה-image נבנה ונסרק, וה-Helm chart נבדק מול ה-schemas של Kubernetes, והכול בלי לצאת מה-runner. סמן את ה-jobs האלה כ-<em>required status checks</em> ב-ruleset של ה-branch, כדי ששום דבר אדום לא ייכנס.</p>
<p>אחרי ה-merge בונים את ה-image שבאמת ייצא.</p>`
      }
    },
    {
      h: { en: "Build once: digest, scan, signature, SBOM", he: "בונים פעם אחת: digest, סריקה, חתימה ו-SBOM" },
      body: {
        en: `<p>This workflow is long, but it has one thread. The build step outputs a digest, and every step after it uses that digest and not the tag:</p>
<pre>name: release
on: { push: { branches: [main] } }
permissions: { contents: read, id-token: write }
env:
  IMAGE: 111122223333.dkr.ecr.eu-west-1.amazonaws.com/shop/web
jobs:
  build:
    runs-on: ubuntu-latest
    outputs: { digest: "\${{ steps.build.outputs.digest }}" }
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6       # pin third-party actions by SHA in real life
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-shop-web-ecr", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/setup-buildx-action@v4
      - id: build
        uses: docker/build-push-action@v7
        with:
          push: true
          tags: "\${{ env.IMAGE }}:\${{ github.sha }}"         # immutable, traceable to a commit
          cache-from: type=gha
          cache-to: type=gha,mode=max
          provenance: mode=max                                # SLSA provenance attestation
          sbom: true                                          # BuildKit SBOM attestation
      - run: trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed "$IMAGE@\${{ steps.build.outputs.digest }}"
      - uses: sigstore/cosign-installer@v4
      - run: |
          cosign sign --yes "$IMAGE@\${{ steps.build.outputs.digest }}"     # keyless: Fulcio cert from the OIDC token
          syft "$IMAGE@\${{ steps.build.outputs.digest }}" -o spdx-json &gt; sbom.spdx.json
          cosign attest --yes --type spdxjson --predicate sbom.spdx.json "$IMAGE@\${{ steps.build.outputs.digest }}"</pre>
<p>The scan checks the exact image that will run. Then cosign signs it without any stored key (<em>keyless</em>): it uses the job's OIDC token, which is why the workflow needs <code>id-token: write</code>. The signature's certificate records the workflow, the repo and the ref, and later the cluster will check them. The SBOM is the list of ingredients inside, attached to the same digest.</p>
<p>The cache line saves the most time. <code>cache-to: type=gha,mode=max</code> caches every layer of a multi-stage build, and a warm rebuild of a Node or Go service typically drops from minutes to well under one.</p>
<p>The registry has to cooperate. Two settings matter here, <code>IMMUTABLE</code> and <code>CONTINUOUS_SCAN</code>:</p>
<pre>resource "aws_ecr_repository" "web" {
  name                 = "shop/web"
  image_tag_mutability = "IMMUTABLE"          # a pushed tag can never point elsewhere
  encryption_configuration { encryption_type = "KMS" }
}

resource "aws_ecr_registry_scanning_configuration" "this" {
  scan_type = "ENHANCED"                      # Amazon Inspector: OS + language packages
  rule {
    scan_frequency = "CONTINUOUS_SCAN"        # re-scans when new CVEs are published
    repository_filter {
      filter      = "shop/*"
      filter_type = "WILDCARD"
    }
  }
}</pre>
<p>With immutable tags, <code>web:1.4.0</code> can never mean two images, so our opening story ends here. Continuous scanning covers what the pipeline can't: a CVE published after the release. Basic ECR scanning runs only on push or by hand. <strong>Enhanced scanning</strong> (Amazon Inspector, billed per image) keeps rescanning, so it can answer "is anything in prod affected by this morning's CVE?". Add a lifecycle policy that expires untagged images and old builds, or the storage grows forever.</p>
<p>One line in the workflow did a lot of work quietly: <code>role-to-assume</code>. Where is the AWS key?</p>`,
        he: `<p>ה-workflow הזה ארוך, אבל יש בו חוט אחד. שלב ה-build מוציא digest, וכל שלב אחריו משתמש ב-digest הזה ולא ב-tag:</p>
<pre>name: release
on: { push: { branches: [main] } }
permissions: { contents: read, id-token: write }
env:
  IMAGE: 111122223333.dkr.ecr.eu-west-1.amazonaws.com/shop/web
jobs:
  build:
    runs-on: ubuntu-latest
    outputs: { digest: "\${{ steps.build.outputs.digest }}" }
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6       # pin third-party actions by SHA in real life
        with: { role-to-assume: "arn:aws:iam::111122223333:role/gha-shop-web-ecr", aws-region: eu-west-1 }
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/setup-buildx-action@v4
      - id: build
        uses: docker/build-push-action@v7
        with:
          push: true
          tags: "\${{ env.IMAGE }}:\${{ github.sha }}"         # immutable, traceable to a commit
          cache-from: type=gha
          cache-to: type=gha,mode=max
          provenance: mode=max                                # SLSA provenance attestation
          sbom: true                                          # BuildKit SBOM attestation
      - run: trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed "$IMAGE@\${{ steps.build.outputs.digest }}"
      - uses: sigstore/cosign-installer@v4
      - run: |
          cosign sign --yes "$IMAGE@\${{ steps.build.outputs.digest }}"     # keyless: Fulcio cert from the OIDC token
          syft "$IMAGE@\${{ steps.build.outputs.digest }}" -o spdx-json &gt; sbom.spdx.json
          cosign attest --yes --type spdxjson --predicate sbom.spdx.json "$IMAGE@\${{ steps.build.outputs.digest }}"</pre>
<p>הסריקה בודקת בדיוק את ה-image שירוץ. אחר כך cosign חותם עליו בלי שום מפתח שמור (<em>keyless</em>): הוא משתמש ב-OIDC token של ה-job, ולכן ה-workflow צריך <code>id-token: write</code>. התעודה של החתימה רושמת את ה-workflow, ה-repo וה-ref, ובהמשך ה-cluster יבדוק אותם. ה-SBOM הוא רשימת הרכיבים שבפנים, והוא מצורף לאותו digest.</p>
<p>שורת ה-cache חוסכת הכי הרבה זמן. ההגדרה <code>cache-to: type=gha,mode=max</code> שומרת כל שכבה של build רב-שלבי, ו-build חוזר עם cache חם של שירות Node או Go יורד בדרך כלל מדקות להרבה פחות מדקה.</p>
<p>גם ה-registry צריך לשתף פעולה. שתי הגדרות חשובות כאן, <code>IMMUTABLE</code> ו-<code>CONTINUOUS_SCAN</code>:</p>
<pre>resource "aws_ecr_repository" "web" {
  name                 = "shop/web"
  image_tag_mutability = "IMMUTABLE"          # a pushed tag can never point elsewhere
  encryption_configuration { encryption_type = "KMS" }
}

resource "aws_ecr_registry_scanning_configuration" "this" {
  scan_type = "ENHANCED"                      # Amazon Inspector: OS + language packages
  rule {
    scan_frequency = "CONTINUOUS_SCAN"        # re-scans when new CVEs are published
    repository_filter {
      filter      = "shop/*"
      filter_type = "WILDCARD"
    }
  }
}</pre>
<p>כש-tags לא יכולים להשתנות, <code>web:1.4.0</code> אף פעם לא יהיה שני images שונים, והסיפור מהפתיחה נגמר כאן. הסריקה הרציפה מכסה את מה שה-pipeline לא יכול: CVE שפורסם אחרי הגרסה. הסריקה הבסיסית של ECR רצה רק ב-push או ידנית. <strong>Enhanced scanning</strong> (דרך Amazon Inspector, בתשלום לכל image) ממשיכה לסרוק, ולכן יודעת לענות על "האם משהו ב-prod מושפע מה-CVE של הבוקר?". הוסף lifecycle policy שמוחקת images בלי tag ו-builds ישנים, אחרת האחסון רק גדל.</p>
<p>שורה אחת ב-workflow עשתה הרבה עבודה בשקט: <code>role-to-assume</code>. איפה המפתח של AWS?</p>`
      }
    },
    {
      h: { en: "No AWS keys: GitHub OIDC and the sub claim", he: "בלי מפתחות של AWS: OIDC של GitHub וה-claim בשם sub" },
      body: {
        en: `<p>There isn't one. GitHub gives the job a signed JWT that says which repo and branch it runs for. AWS STS checks it against an IAM OIDC provider for <code>token.actions.githubusercontent.com</code> and returns credentials that are valid for an hour by default. So all the security is in the role's trust policy, in the two lines under <code>StringEquals</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:org/shop-web:ref:refs/heads/main"
      }
    }
  }]
}</pre>
<p><code>aud</code> says who the token is for, and <code>sub</code> says who is asking. The value of <code>sub</code> depends on how the job was started:</p>
<table>
<tr><th>Job context</th><th>The <code>sub</code> claim looks like</th></tr>
<tr><td>Push to a branch</td><td><code>repo:org/shop-web:ref:refs/heads/main</code></td></tr>
<tr><td>Tag</td><td><code>repo:org/shop-web:ref:refs/tags/v1.4.0</code></td></tr>
<tr><td>Pull request</td><td><code>repo:org/shop-web:pull_request</code></td></tr>
<tr><td>Job with <code>environment: prod</code></td><td><code>repo:org/shop-web:environment:prod</code> (replaces the ref form!)</td></tr>
</table>
<p>The last row is the classic gotcha. You add <code>environment: prod</code> to a job that worked, and it fails with <em>Not authorized to perform sts:AssumeRoleWithWebIdentity</em>, because the subject changed its form.</p>
<p>There is a newer one too. In repositories created after 15 July 2026, the default subject also contains numeric IDs: <code>repo:OWNER@OWNER-ID/REPO@REPO-ID:ref:refs/heads/main</code>. This way, somebody who takes over a deleted organization's name can't get your role. Older repos keep the form in the table unless you opt in, so check which one yours sends before you write the policy.</p>
<p>The classic hole is <code>StringLike</code> with <code>repo:org/*</code>: every repo in the organization, including a forgotten sandbox, can now push to prod's registry. Keep the permissions small as well: <code>ecr:GetAuthorizationToken</code> on <code>*</code>, and on the one repository ARN <code>ecr:BatchCheckLayerAvailability</code>, <code>InitiateLayerUpload</code>, <code>UploadLayerPart</code>, <code>CompleteLayerUpload</code>, <code>PutImage</code> and <code>BatchGetImage</code>.</p>
<p>A signed image is now in the registry, and nothing runs it yet.</p>`,
        he: `<p>אין כזה. GitHub נותן ל-job JWT חתום שאומר עבור איזה repo ו-branch הוא רץ. ה-STS של AWS בודק אותו מול IAM OIDC provider של <code>token.actions.githubusercontent.com</code>, ומחזיר credentials שתקפים לשעה כברירת מחדל. לכן כל האבטחה נמצאת ב-trust policy של ה-role, בשתי השורות שמתחת ל-<code>StringEquals</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:org/shop-web:ref:refs/heads/main"
      }
    }
  }]
}</pre>
<p>ה-<code>aud</code> אומר למי ה-token מיועד, וה-<code>sub</code> אומר מי מבקש. הערך של <code>sub</code> תלוי באיך ה-job התחיל:</p>
<table>
<tr><th>הקשר ה-job</th><th>איך ה-claim בשם <code>sub</code> נראה</th></tr>
<tr><td>Push ל-branch</td><td><code>repo:org/shop-web:ref:refs/heads/main</code></td></tr>
<tr><td>Tag</td><td><code>repo:org/shop-web:ref:refs/tags/v1.4.0</code></td></tr>
<tr><td>Pull request</td><td><code>repo:org/shop-web:pull_request</code></td></tr>
<tr><td>Job עם <code>environment: prod</code></td><td><code>repo:org/shop-web:environment:prod</code> (מחליף את צורת ה-ref!)</td></tr>
</table>
<p>השורה האחרונה היא הפח הקלאסי. מוסיפים <code>environment: prod</code> ל-job שעבד, והוא נכשל עם <em>Not authorized to perform sts:AssumeRoleWithWebIdentity</em>, כי ה-subject שינה צורה.</p>
<p>יש גם פח חדש יותר. ב-repos שנוצרו אחרי 15 ביולי 2026, ה-subject הרגיל כולל גם מזהים מספריים: <code>repo:OWNER@OWNER-ID/REPO@REPO-ID:ref:refs/heads/main</code>. כך מי שתופס שם של ארגון שנמחק לא יכול לקבל את ה-role שלך. repos ישנים נשארים עם הצורה שבטבלה אלא אם ביקשת אחרת, אז בדוק מה שלך שולח לפני שאתה כותב את ה-policy.</p>
<p>החור הקלאסי הוא <code>StringLike</code> עם <code>repo:org/*</code>: כל repo בארגון, כולל sandbox נשכח, יכול עכשיו לעשות push ל-registry של prod. שמור גם על הרשאות קטנות: <code>ecr:GetAuthorizationToken</code> על <code>*</code>, ועל ה-ARN של ה-repository האחד <code>ecr:BatchCheckLayerAvailability</code>, <code>InitiateLayerUpload</code>, <code>UploadLayerPart</code>, <code>CompleteLayerUpload</code>, <code>PutImage</code> ו-<code>BatchGetImage</code>.</p>
<p>ב-registry יש עכשיו image חתום, ועדיין אף אחד לא מריץ אותו.</p>`
      }
    },
    {
      h: { en: "From a Git commit to a canary, and on to prod", he: "מ-commit ב-Git לקנרית, ומשם ל-prod" },
      body: {
        en: `<p>CI's last act is a commit. This job writes the digest into the dev folder of the GitOps repo, with a short-lived GitHub App token that can reach only that repo:</p>
<pre>  deploy-dev:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - id: app-token
        uses: actions/create-github-app-token@v3                  # short-lived, scoped to the gitops repo
        with: { client-id: "\${{ vars.GITOPS_APP_CLIENT_ID }}", private-key: "\${{ secrets.GITOPS_APP_KEY }}", repositories: shop-gitops }
      - uses: actions/checkout@v7
        with: { repository: org/shop-gitops, token: "\${{ steps.app-token.outputs.token }}" }
      - run: |
          cd envs/dev/web
          kustomize edit set image web=$IMAGE@\${{ needs.build.outputs.digest }}
          git commit -am "web(dev): \${{ github.sha }}" &amp;&amp; git push</pre>
<p>You could also let <strong>Argo CD Image Updater</strong> watch ECR and write the digest to Git itself. Recent versions configure it with an <code>ImageUpdater</code> custom resource, older ones with annotations. CI gets simpler, but it's less clear which commit triggered which deploy.</p>
<p>From here the cluster pulls. Argo CD (<code>syncPolicy.automated</code> with <code>prune</code> and <code>selfHeal</code>) applies the new spec. Argo Rollouts replaces the usual Deployment and moves traffic in steps, through the AWS Load Balancer Controller, while it asks Prometheus if things are fine. Look at the weights, and then at <code>failureLimit</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: web }
spec:
  replicas: 10
  strategy:
    canary:
      canaryService: web-canary
      stableService: web-stable
      trafficRouting: { alb: { ingress: web, servicePort: 80 } }
      analysis:
        templates: [ { templateName: success-rate } ]
        startingStep: 1
        args: [ { name: service, value: web-canary } ]
      steps:
        - setWeight: 10
        - pause: { duration: 5m }
        - setWeight: 30
        - pause: { duration: 10m }
        - setWeight: 60
        - pause: { duration: 10m }
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: success-rate }
spec:
  args: [ { name: service } ]
  metrics:
    - name: success-rate
      interval: 1m
      failureLimit: 2
      successCondition: result[0] &gt;= 0.99
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service}}",code!~"5.."}[2m]))
            / sum(rate(http_requests_total{service="{{args.service}}"}[2m]))</pre>
<p>Every minute Prometheus is asked for the share of requests to the canary that weren't 5xx. <code>failureLimit: 2</code> means two bad measurements are tolerated. The third one aborts the rollout and sends 100% of the traffic back to stable within seconds, with no human.</p>
<p><strong>Promotion</strong> to staging and prod is a PR in the GitOps repo that copies the <em>same digest</em> from the dev overlay, with CODEOWNERS or a GitHub environment approval guarding prod. There's no rebuild, so what you tested is byte for byte what you ship.</p>
<p>The cluster gets the last word. An admission policy (Kyverno's <code>ImageValidatingPolicy</code> or the Sigstore policy-controller) rejects any image that wasn't signed by the release workflow of <code>org/shop-web</code> on <code>main</code>.</p>
<p>All of this was written for GitHub Actions. How much of it holds if your company uses something else?</p>`,
        he: `<p>הפעולה האחרונה של ה-CI היא commit. ה-job הזה כותב את ה-digest לתיקיית dev ב-repo של GitOps, עם token קצר חיים של GitHub App שמגיע רק ל-repo הזה:</p>
<pre>  deploy-dev:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - id: app-token
        uses: actions/create-github-app-token@v3                  # short-lived, scoped to the gitops repo
        with: { client-id: "\${{ vars.GITOPS_APP_CLIENT_ID }}", private-key: "\${{ secrets.GITOPS_APP_KEY }}", repositories: shop-gitops }
      - uses: actions/checkout@v7
        with: { repository: org/shop-gitops, token: "\${{ steps.app-token.outputs.token }}" }
      - run: |
          cd envs/dev/web
          kustomize edit set image web=$IMAGE@\${{ needs.build.outputs.digest }}
          git commit -am "web(dev): \${{ github.sha }}" &amp;&amp; git push</pre>
<p>אפשר גם לתת ל-<strong>Argo CD Image Updater</strong> לעקוב אחרי ECR ולכתוב את ה-digest ל-Git בעצמו. בגרסאות חדשות מגדירים אותו עם custom resource בשם <code>ImageUpdater</code>, ובישנות עם annotations. ה-CI נעשה פשוט יותר, אבל פחות ברור איזה commit גרם לאיזה deploy.</p>
<p>מכאן ה-cluster מושך. Argo CD (עם <code>syncPolicy.automated</code>, <code>prune</code> ו-<code>selfHeal</code>) מחיל את ה-spec החדש. Argo Rollouts מחליף את ה-Deployment הרגיל ומזיז תעבורה בשלבים, דרך ה-AWS Load Balancer Controller, ותוך כדי שואל את Prometheus אם הכול בסדר. הסתכל על המשקלים, ואז על <code>failureLimit</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: web }
spec:
  replicas: 10
  strategy:
    canary:
      canaryService: web-canary
      stableService: web-stable
      trafficRouting: { alb: { ingress: web, servicePort: 80 } }
      analysis:
        templates: [ { templateName: success-rate } ]
        startingStep: 1
        args: [ { name: service, value: web-canary } ]
      steps:
        - setWeight: 10
        - pause: { duration: 5m }
        - setWeight: 30
        - pause: { duration: 10m }
        - setWeight: 60
        - pause: { duration: 10m }
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: success-rate }
spec:
  args: [ { name: service } ]
  metrics:
    - name: success-rate
      interval: 1m
      failureLimit: 2
      successCondition: result[0] &gt;= 0.99
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service}}",code!~"5.."}[2m]))
            / sum(rate(http_requests_total{service="{{args.service}}"}[2m]))</pre>
<p>בכל דקה שואלים את Prometheus איזה חלק מהבקשות לקנרית לא היה 5xx. ההגדרה <code>failureLimit: 2</code> אומרת ששתי מדידות גרועות עוד נסבלות. השלישית עוצרת את ה-rollout ומחזירה 100% מהתעבורה ל-stable תוך שניות, בלי בן אדם.</p>
<p><strong>קידום</strong> ל-staging ול-prod הוא PR ב-repo של GitOps שמעתיק את <em>אותו digest</em> מה-overlay של dev, כשעל prod שומרים CODEOWNERS או אישור של GitHub environment. אין build מחדש, ולכן מה שבדקת הוא בדיוק, byte אחרי byte, מה שאתה משחרר.</p>
<p>המילה האחרונה היא של ה-cluster. admission policy (<code>ImageValidatingPolicy</code> של Kyverno או ה-policy-controller של Sigstore) דוחה כל image שלא נחתם על ידי ה-release workflow של <code>org/shop-web</code> על <code>main</code>.</p>
<p>כל זה נכתב ל-GitHub Actions. כמה מזה נשאר נכון אם החברה שלך משתמשת במשהו אחר?</p>`
      }
    },
    {
      h: { en: "The same pipeline on other platforms", he: "אותו pipeline בפלטפורמות אחרות" },
      body: {
        en: `<p>Most of it. Digests, signatures and GitOps don't depend on the CI system. What changes is the YAML, where the jobs run, and how they prove who they are. If you're choosing a platform, start from the row about cloud auth without keys:</p>
<table>
<tr><th></th><th>GitHub Actions</th><th>Azure DevOps Pipelines</th><th>GitLab CI</th><th>AWS CodePipeline + CodeBuild</th><th>Google Cloud Build</th></tr>
<tr><td>YAML model</td><td><code>.github/workflows/*.yml</code>: workflow → jobs → steps; reusable workflows, composite actions</td><td><code>azure-pipelines.yml</code>: stages → jobs → steps; templates with <code>extends</code></td><td><code>.gitlab-ci.yml</code>: stages → jobs; <code>include</code>, <code>extends</code>, CI/CD components catalog</td><td><code>buildspec.yml</code> per build + a pipeline definition (stages/actions) usually in IaC</td><td><code>cloudbuild.yaml</code>: each step is a container image</td></tr>
<tr><td>Runners</td><td>GitHub-hosted (Linux/Windows/macOS, larger and GPU sizes), self-hosted, ARC on Kubernetes</td><td>Microsoft-hosted agents, self-hosted, VMSS scale-set agents / Managed DevOps Pools</td><td>SaaS runners, self-managed runners (Kubernetes executor, autoscaling)</td><td>Managed CodeBuild compute (EC2 or Lambda); CodeBuild can also host GitHub Actions runners</td><td>Default pool or private pools in your VPC</td></tr>
<tr><td>Cloud auth without keys</td><td>OIDC to AWS, Azure, GCP and others</td><td>Workload identity federation service connections (Azure first; OIDC tokens usable elsewhere)</td><td><code>id_tokens</code> (OIDC) to any cloud</td><td>Native IAM role, nothing to federate inside AWS</td><td>Native service account</td></tr>
<tr><td>Environments / approvals</td><td>Environments with required reviewers, wait timers, branch rules</td><td>Environments with approvals and checks (business hours, Azure Monitor gates, invoke function)</td><td>Protected environments, deployment approvals (paid tiers)</td><td>Manual approval action in a stage</td><td>Build approvals on triggers; promotion usually via Cloud Deploy</td></tr>
<tr><td>Ecosystem</td><td>Largest marketplace of actions (pin by SHA)</td><td>Marketplace extensions and tasks</td><td>Components catalog, built-in SAST/DAST in higher tiers</td><td>Small; AWS integrations</td><td>Community builders</td></tr>
<tr><td>Pricing model</td><td>Per-minute for hosted runners on private repos beyond included minutes; free for public repos</td><td>Per parallel job (one free hosted job with a monthly minute cap for private projects)</td><td>Compute minutes per tier, plus per-seat plans</td><td>CodeBuild per build-minute; CodePipeline V2 per action-execution minute</td><td>Per build-minute with a monthly free allowance</td></tr>
</table>
<p>All five can work without stored cloud keys, so there's no excuse for them anywhere. The approvals row differs more: if your process depends on gates such as business hours or a monitoring check, Azure DevOps has the most of them built in.</p>
<p>Pricing details change often (GitHub, for example, has revised runner billing more than once), so check the current pages before you quote numbers in a design review.</p>
<p>A company that already has a hundred pipelines in one system has a different problem: moving them.</p>`,
        he: `<p>הרוב. digests, חתימות ו-GitOps לא תלויים במערכת ה-CI. מה שמשתנה הוא ה-YAML, איפה ה-jobs רצים, ואיך הם מוכיחים מי הם. אם אתה בוחר פלטפורמה, התחל מהשורה על הזדהות לענן בלי keys:</p>
<table>
<tr><th></th><th>GitHub Actions</th><th>Azure DevOps Pipelines</th><th>GitLab CI</th><th>AWS CodePipeline + CodeBuild</th><th>Google Cloud Build</th></tr>
<tr><td>מודל ה-YAML</td><td><code>.github/workflows/*.yml</code>: workflow → jobs → steps; reusable workflows, composite actions</td><td><code>azure-pipelines.yml</code>: stages ← jobs ← steps; templates עם <code>extends</code></td><td><code>.gitlab-ci.yml</code>: stages → jobs; <code>include</code>, <code>extends</code>, קטלוג CI/CD components</td><td><code>buildspec.yml</code> לכל build, ועוד הגדרת pipeline (stages/actions) שבדרך כלל יושבת ב-IaC</td><td><code>cloudbuild.yaml</code>: כל step הוא container image</td></tr>
<tr><td>Runners</td><td>GitHub-hosted (Linux/Windows/macOS, גדלים גדולים ו-GPU), self-hosted, ARC על Kubernetes</td><td>Microsoft-hosted agents, self-hosted, VMSS scale-set agents / Managed DevOps Pools</td><td>SaaS runners, self-managed runners (Kubernetes executor, autoscaling)</td><td>Compute מנוהל של CodeBuild (EC2 או Lambda); CodeBuild יכול גם לארח runners של GitHub Actions</td><td>Pool ברירת מחדל או private pools ב-VPC שלך</td></tr>
<tr><td>הזדהות לענן בלי keys</td><td>OIDC ל-AWS, Azure, GCP ועוד</td><td>Service connections עם workload identity federation (בעיקר Azure; אפשר להשתמש ב-OIDC tokens גם במקומות אחרים)</td><td><code>id_tokens</code> (OIDC) לכל ענן</td><td>IAM role מובנה, אין מה לעשות federation בתוך AWS</td><td>Service account מובנה</td></tr>
<tr><td>Environments ואישורים</td><td>Environments עם required reviewers, wait timers, חוקי branch</td><td>Environments עם approvals ו-checks (שעות עבודה, gates של Azure Monitor, הפעלת function)</td><td>Protected environments, deployment approvals (בתוכניות בתשלום)</td><td>Manual approval action בתוך stage</td><td>Build approvals על triggers; קידום בדרך כלל דרך Cloud Deploy</td></tr>
<tr><td>אקוסיסטם</td><td>ה-marketplace הכי גדול של actions (לנעול לפי SHA)</td><td>Extensions ו-tasks ב-marketplace</td><td>קטלוג components, SAST/DAST מובנים בתוכניות הגבוהות</td><td>קטן; אינטגרציות של AWS</td><td>Builders של הקהילה</td></tr>
<tr><td>מודל תמחור</td><td>לפי דקה ל-hosted runners ב-repos פרטיים מעבר לדקות הכלולות; חינם ל-repos ציבוריים</td><td>לפי parallel job (job מתארח אחד בחינם עם תקרת דקות חודשית לפרויקטים פרטיים)</td><td>דקות compute לפי tier, ועוד תוכניות לפי משתמש</td><td>CodeBuild לפי דקת build; CodePipeline V2 לפי דקת הרצה של action</td><td>לפי דקת build, עם מכסה חינמית חודשית</td></tr>
</table>
<p>כל החמש יודעות לעבוד בלי מפתחות ענן שמורים, אז אין להם תירוץ בשום מקום. בשורת האישורים יש יותר הבדלים: אם התהליך שלך תלוי ב-gates כמו שעות עבודה או בדיקת ניטור, ב-Azure DevOps יש הכי הרבה כאלה מובנים.</p>
<p>פרטי התמחור משתנים הרבה (GitHub, למשל, עדכנו את החיוב על runners יותר מפעם אחת), אז בדוק את הדפים העדכניים לפני שאתה מצטט מספרים ב-design review.</p>
<p>לחברה שכבר יש לה מאה pipelines במערכת אחת יש בעיה אחרת: להעביר אותם.</p>`
      }
    },
    {
      h: { en: "Moving from Azure DevOps to GitHub Actions", he: "לעבור מ-Azure DevOps ל-GitHub Actions" },
      body: {
        en: `<p>This is a common move, and most concepts have a direct partner. The third column is where migrations get stuck:</p>
<table>
<tr><th>Azure DevOps</th><th>GitHub Actions</th><th>Watch out</th></tr>
<tr><td>Pipeline (<code>azure-pipelines.yml</code>)</td><td>Workflow (<code>.github/workflows/x.yml</code>)</td><td>One repo can have many workflows; each has its own triggers</td></tr>
<tr><td>Stage</td><td>A job (or a call to a reusable workflow) chained with <code>needs</code></td><td>No first-class stage; a "stage" is a group of jobs</td></tr>
<tr><td>Job / step / task</td><td>Job / step / action (<code>uses:</code>)</td><td><code>dependsOn</code> → <code>needs</code>, <code>condition</code> → <code>if</code></td></tr>
<tr><td>Template (steps/jobs/stages, <code>extends</code>)</td><td>Composite action (steps) or reusable workflow (<code>on: workflow_call</code>)</td><td>Reusable workflows nest up to a limited depth; check current limits</td></tr>
<tr><td>Service connection (workload identity federation)</td><td>OIDC + cloud role (<code>azure/login</code> with a federated credential, <code>configure-aws-credentials</code>)</td><td>Restrict the federated subject to repo + environment</td></tr>
<tr><td>Variable group (optionally Key Vault-linked)</td><td>Org/repo/environment variables and secrets</td><td>No direct Key Vault link; fetch at runtime with OIDC</td></tr>
<tr><td>Environment + approvals and checks</td><td>Environment + protection rules (required reviewers, wait timer, deployment branches)</td><td>Fewer built-in gate types; custom deployment protection rules via GitHub Apps</td></tr>
<tr><td>Agent pool</td><td>Runner group + labels</td><td>Self-hosted runners on public repos are dangerous</td></tr>
<tr><td>Pipeline artifacts</td><td><code>actions/upload-artifact</code> / <code>download-artifact</code></td><td>Retention is configurable; default 90 days</td></tr>
<tr><td>Runtime parameters</td><td><code>workflow_dispatch</code> inputs</td><td>Typed inputs: string, boolean, choice, number, environment</td></tr>
</table>
<p>GitHub has a tool for the mechanical part. <code>audit</code> tells you how much of your estate can be converted, and <code>dry-run</code> writes the workflow for one pipeline without touching anything:</p>
<pre>gh extension install github/gh-actions-importer
gh actions-importer audit azure-devops --output-dir out/        # inventory and feasibility report
gh actions-importer dry-run azure-devops pipeline --pipeline-id 42 --output-dir out/</pre>
<p>The importer handles the mechanical 70-80%. What remains is usually identity (service connections become OIDC), approvals, and variable groups linked to Key Vault. Move one service end to end first, and only then the rest.</p>
<p>Back to staging and production. They can still differ in configuration, but no longer in the image: both name the same digest, and the cluster refuses anything unsigned. What to remember: build once, refer to the digest everywhere, and let Git, not CI, tell the cluster what to run. The canary part continues in <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>, and signatures and provenance in <a href="#/lesson/staff-supply-chain">supply-chain security</a>.</p>`,
        he: `<p>זה מעבר נפוץ, ולרוב המושגים יש בן זוג ישיר. העמודה השלישית היא המקום שבו מעברים נתקעים:</p>
<table>
<tr><th>Azure DevOps</th><th>GitHub Actions</th><th>שים לב</th></tr>
<tr><td>Pipeline (<code>azure-pipelines.yml</code>)</td><td>Workflow (<code>.github/workflows/x.yml</code>)</td><td>ב-repo אחד יכולים להיות הרבה workflows, ולכל אחד triggers משלו</td></tr>
<tr><td>Stage</td><td>Job (או קריאה ל-reusable workflow) שמשורשר עם <code>needs</code></td><td>אין stage כמושג מובנה; "stage" הוא קבוצת jobs</td></tr>
<tr><td>Job / step / task</td><td>Job / step / action (<code>uses:</code>)</td><td><code>dependsOn</code> הופך ל-<code>needs</code>, ו-<code>condition</code> הופך ל-<code>if</code></td></tr>
<tr><td>Template (steps/jobs/stages, <code>extends</code>)</td><td>Composite action (ל-steps) או reusable workflow (<code>on: workflow_call</code>)</td><td>יש מגבלת עומק לקינון של reusable workflows; בדוק את המגבלות העדכניות</td></tr>
<tr><td>Service connection (עם workload identity federation)</td><td>OIDC ועוד role בענן (<code>azure/login</code> עם federated credential, <code>configure-aws-credentials</code>)</td><td>תגביל את ה-subject ב-federation ל-repo ול-environment</td></tr>
<tr><td>Variable group (אפשר מקושר ל-Key Vault)</td><td>Variables ו-secrets ברמת org, repo או environment</td><td>אין קישור ישיר ל-Key Vault; שולפים בזמן ריצה עם OIDC</td></tr>
<tr><td>Environment עם approvals ו-checks</td><td>Environment עם protection rules (required reviewers, wait timer, deployment branches)</td><td>פחות סוגי gates מובנים; custom deployment protection rules דרך GitHub Apps</td></tr>
<tr><td>Agent pool</td><td>Runner group ו-labels</td><td>Self-hosted runners על repos ציבוריים זה מסוכן</td></tr>
<tr><td>Pipeline artifacts</td><td><code>actions/upload-artifact</code> / <code>download-artifact</code></td><td>ה-retention ניתן להגדרה; ברירת המחדל 90 יום</td></tr>
<tr><td>Runtime parameters</td><td>Inputs של <code>workflow_dispatch</code></td><td>Inputs עם טיפוסים: string, boolean, choice, number, environment</td></tr>
</table>
<p>ל-GitHub יש כלי לחלק המכני. הפקודה <code>audit</code> אומרת כמה מהקיים אפשר להמיר, ו-<code>dry-run</code> כותבת את ה-workflow של pipeline אחד בלי לגעת בכלום:</p>
<pre>gh extension install github/gh-actions-importer
gh actions-importer audit azure-devops --output-dir out/        # inventory and feasibility report
gh actions-importer dry-run azure-devops pipeline --pipeline-id 42 --output-dir out/</pre>
<p>ה-importer מטפל ב-70-80% המכניים. מה שנשאר הוא בדרך כלל identity (service connections הופכים ל-OIDC), אישורים, ו-variable groups שמקושרים ל-Key Vault. העבר קודם שירות אחד מקצה לקצה, ורק אז את השאר.</p>
<p>נחזור ל-staging ול-production. הם עדיין יכולים להיות שונים בקונפיגורציה, אבל כבר לא ב-image: שניהם מצביעים על אותו digest, וה-cluster מסרב לכל דבר שלא נחתם. מה לזכור: בנה פעם אחת, הפנה ל-digest בכל מקום, ותן ל-Git, לא ל-CI, להגיד ל-cluster מה להריץ. החלק של הקנרית ממשיך בשיעור על <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>, והחתימות וה-provenance בשיעור על <a href="#/lesson/staff-supply-chain">אבטחת supply chain</a>.</p>`
      }
    }
  ],
  diagram: "PR: lint/test -> build (no push) -> trivy -> kubeconform        [required checks]\nmain: OIDC(sub=repo:org/shop-web:ref:refs/heads/main) -> buildx(cache gha) -> ECR (IMMUTABLE) @sha256:...\n      -> trivy + Inspector -> cosign sign + SBOM attest\n      -> commit digest to gitops/envs/dev -> Argo CD sync -> Rollout canary 10/30/60/100 + Prometheus analysis\npromote: PR copies SAME digest -> envs/staging -> envs/prod (approval) -> Kyverno ImageValidatingPolicy at admission",
  handsOn: [
    { cmd: "aws ecr describe-images --repository-name shop/web --query 'sort_by(imageDetails,&imagePushedAt)[-3:].[imageDigest,imageTags[0]]' --output table", what: { en: "Show the last three images with their digests and tags. The digest is the identity you promote.", he: "מציג את שלושת ה-images האחרונים עם ה-digests וה-tags שלהם. ה-digest הוא הזהות שאותה מקדמים." } },
    { cmd: "cosign verify $IMAGE@sha256:<digest> --certificate-identity-regexp 'https://github.com/org/shop-web/.github/workflows/release.yml@refs/heads/main' --certificate-oidc-issuer https://token.actions.githubusercontent.com", what: { en: "Prove the image was signed by the release workflow on main, which is exactly what the admission policy checks.", he: "מוכיח שה-image נחתם ע\"י ה-release workflow על main. זה בדיוק מה שה-admission policy בודק." } },
    { cmd: "aws inspector2 list-findings --filter-criteria '{\"ecrImageRepositoryName\":[{\"comparison\":\"EQUALS\",\"value\":\"shop/web\"}],\"severity\":[{\"comparison\":\"EQUALS\",\"value\":\"CRITICAL\"}]}' --query 'findings[].title'", what: { en: "List critical CVEs that enhanced scanning found in the repo, including ones published after the image was pushed.", he: "מציג CVEs קריטיים שה-enhanced scanning מצא ב-repo, כולל כאלה שפורסמו אחרי שה-image עלה." } },
    { cmd: "kubectl argo rollouts get rollout web -n shop --watch", what: { en: "Watch the canary move through its weights and analysis runs; abort with kubectl argo rollouts abort web.", he: "עוקב אחרי ה-canary כשהוא עובר בין המשקלים וה-analysis runs. עוצרים עם kubectl argo rollouts abort web." } },
    { cmd: "argocd app diff shop-web-prod && argocd app history shop-web-prod", what: { en: "See what Argo CD would change in prod and which Git revisions (and therefore digests) were deployed when.", he: "רואים מה Argo CD ישנה ב-prod, ואיזה revisions של Git (ולכן איזה digests) נפרסו ומתי." } }
  ],
  mnemonic: {
    en: "Build once, Digest forever, Sign what you ship, Git decides, Canary proves: B-D-S-G-C.",
    he: "בונים פעם אחת, digest לתמיד, חותמים על מה ששולחים, Git מחליט, ה-canary מוכיח."
  },
  pitfalls: [
    { en: "Deploying by tag (or :latest) instead of digest. With mutable tags, what ran in staging and what runs in prod can differ silently; with IMMUTABLE ECR tags plus digest references, they cannot.", he: "לפרוס לפי tag (או :latest) במקום digest. עם tags שאפשר לשנות, מה שרץ ב-staging ומה שרץ ב-prod יכולים להיות שונים בשקט. עם tags מסוג IMMUTABLE ב-ECR והפניות לפי digest, זה לא יכול לקרות." },
    { en: "A trust policy with StringLike repo:org/* or no sub condition at all. Any repo (or a fork's workflow in some setups) can assume your deploy role.", he: "Trust policy עם StringLike על repo:org/*, או בלי תנאי sub בכלל. כל repo (ובחלק מההגדרות גם workflow של fork) יכול לקבל את ה-role של ה-deploy שלך." },
    { en: "Rebuilding the image per environment. A rebuild pulls newer base layers and dependencies, so prod runs something you never tested; promote the digest.", he: "לבנות את ה-image מחדש לכל סביבה. build חדש מושך שכבות בסיס ותלויות חדשות יותר, כך ש-prod מריץ משהו שמעולם לא בדקת. תקדם את ה-digest." },
    { en: "Giving CI kubectl access to the cluster 'just for deploys'. It turns every workflow compromise into a cluster compromise; with GitOps, CI only writes to Git and Argo CD pulls.", he: "לתת ל-CI גישת kubectl ל-cluster 'רק בשביל deploys'. זה הופך כל פריצה ל-workflow לפריצה ל-cluster. עם GitOps, ה-CI רק כותב ל-Git, ו-Argo CD מושך." }
  ],
  interview: [
    {
      q: { en: "Design the pipeline from merge to production on EKS. Where are the trust boundaries?", he: "תתכנן את ה-pipeline מ-merge עד production על EKS. איפה גבולות האמון?" },
      a: { en: "Merge to main triggers a build job that assumes an IAM role via GitHub OIDC; the trust policy pins aud and sub to this repo's main branch, and the role can only push to one ECR repo. The image goes to an immutable repo, is scanned, signed keyless with cosign and gets an SBOM attestation. CI commits the digest to the GitOps repo with a short-lived GitHub App token. Argo CD, inside the cluster, pulls and syncs; Argo Rollouts canaries with Prometheus analysis. Promotion is a PR copying the digest, with approval for prod. At admission Kyverno verifies the signature identity. Boundaries: GitHub to AWS (OIDC sub), CI to cluster (only via Git), registry to cluster (signature verification).", he: "Merge ל-main מפעיל job של build שמקבל IAM role דרך OIDC של GitHub. ה-trust policy נועל את aud ואת sub ל-branch ה-main של ה-repo הזה, וה-role יכול לעשות push רק ל-repo אחד ב-ECR. ה-image נכנס ל-repo עם tags קבועים, נסרק, נחתם keyless עם cosign ומקבל attestation של SBOM. ה-CI עושה commit של ה-digest ל-repo של GitOps עם token קצר-חיים של GitHub App. Argo CD, מתוך ה-cluster, מושך ומסנכרן, ו-Argo Rollouts מריץ canary עם analysis מול Prometheus. קידום הוא PR שמעתיק את ה-digest, עם אישור ל-prod. ב-admission, Kyverno מאמת את ה-identity של החתימה. הגבולות: GitHub מול AWS (ה-sub של OIDC), CI מול cluster (רק דרך Git), ו-registry מול cluster (אימות חתימה)." }
    },
    {
      q: { en: "Your team uses Azure DevOps with variable groups linked to Key Vault and service connections. How do you migrate to GitHub Actions?", he: "הצוות שלך עובד עם Azure DevOps, עם variable groups שמקושרים ל-Key Vault ועם service connections. איך עוברים ל-GitHub Actions?" },
      a: { en: "Run gh actions-importer audit to inventory pipelines and get a conversion report, then dry-run per pipeline. Templates become composite actions or reusable workflows; stages become jobs with needs; environments with approvals map to GitHub environments with required reviewers. Service connections become OIDC: a federated credential on the Entra app or managed identity with subject repo:org/x:environment:prod, and azure/login in the workflow. Key Vault-linked variable groups become a runtime fetch from Key Vault after OIDC login, not copied secrets. Migrate one service end to end first, run both systems in parallel for a release, then cut over.", he: "מריצים gh actions-importer audit כדי למפות את ה-pipelines ולקבל דוח המרה, ואז dry-run לכל pipeline. Templates הופכים ל-composite actions או ל-reusable workflows. Stages הופכים ל-jobs עם needs. Environments עם approvals ממופים ל-GitHub environments עם required reviewers. Service connections הופכים ל-OIDC: federated credential על ה-app ב-Entra או על managed identity, עם subject בצורה repo:org/x:environment:prod, ו-azure/login ב-workflow. Variable groups שמקושרים ל-Key Vault הופכים לשליפה בזמן ריצה מ-Key Vault אחרי login עם OIDC, ולא להעתקה של סודות. קודם מעבירים שירות אחד מקצה לקצה, מריצים את שתי המערכות במקביל ל-release אחד, ורק אז עוברים." }
    },
    {
      q: { en: "The canary passes analysis but users report errors after full rollout. What went wrong and how do you harden it?", he: "ה-canary עבר את ה-analysis, אבל אחרי rollout מלא משתמשים מדווחים על שגיאות. מה השתבש ואיך מחזקים את זה?" },
      a: { en: "Usual causes: the query measured too little traffic at 10% to be significant, it looked at the wrong labels (stable plus canary blended), the error only appears under full load (connection pools, DB contention), or it only affects a segment (one region, one client version). Fixes: analysis on the canary service only with a minimum request count, add latency p99 and saturation metrics, keep analysis running in the background through 100%, add a post-promotion analysis step, and pin a rollback runbook: argo rollouts undo, or revert the digest in Git.", he: "הסיבות הרגילות: ב-10% היו מעט מדי בקשות כדי שהמדידה תהיה מובהקת. או שה-query הסתכל על labels לא נכונים (stable ו-canary מעורבבים). או שהשגיאה מופיעה רק תחת עומס מלא (connection pools, תחרות על ה-DB). או שהיא פוגעת רק בפלח מסוים (region אחד, גרסת client אחת). התיקונים: analysis רק על ה-service של ה-canary עם מינימום בקשות, הוספת latency p99 ומדדי saturation, להשאיר את ה-analysis רץ ברקע עד 100%, להוסיף שלב analysis אחרי הקידום, ו-runbook מוכן ל-rollback: argo rollouts undo, או revert של ה-digest ב-Git." }
    }
  ],
  quiz: [
    {
      q: { en: "A job that worked suddenly fails to assume its AWS role after you added environment: prod to it. Why?", he: "Job שעבד פתאום נכשל בקבלת ה-role ב-AWS אחרי שהוספת לו environment: prod. למה?" },
      options: [
        { en: "Environments disable OIDC", he: "Environments מבטלים OIDC" },
        { en: "The token's sub became repo:org/x:environment:prod, which the trust policy does not allow", he: "ה-sub ב-token הפך ל-repo:org/x:environment:prod, וה-trust policy לא מאשר אותו" },
        { en: "The role's session duration is too short", he: "משך ה-session של ה-role קצר מדי" },
        { en: "ECR does not support environments", he: "ECR לא תומך ב-environments" }
      ],
      answer: 1,
      explain: { en: "With an environment, the sub claim uses the environment form instead of the ref form. Add that exact subject to the trust policy.", he: "כשיש environment, ה-claim בשם sub משתמש בצורת ה-environment במקום בצורת ה-ref. תוסיף את ה-subject המדויק הזה ל-trust policy." }
    },
    {
      q: { en: "Why promote by digest rather than rebuilding for each environment?", he: "למה מקדמים לפי digest במקום לבנות מחדש לכל סביבה?" },
      options: [
        { en: "Digests are shorter than tags", he: "Digests קצרים יותר מ-tags" },
        { en: "ECR charges per build", he: "ECR גובה כסף לכל build" },
        { en: "The bytes tested in staging are exactly the bytes deployed to prod, and signatures stay valid", he: "הביטים שנבדקו ב-staging הם בדיוק הביטים שנפרסים ב-prod, והחתימות נשארות תקפות" },
        { en: "Argo CD cannot read tags", he: "Argo CD לא יודע לקרוא tags" }
      ],
      answer: 2,
      explain: { en: "A digest is a content hash. Rebuilding pulls newer layers and produces a different, untested, unsigned artifact.", he: "Digest הוא hash של התוכן. build חדש מושך שכבות חדשות ומייצר artifact אחר, שלא נבדק ולא נחתם." }
    },
    {
      q: { en: "What does ECR enhanced scanning add over basic scanning?", he: "מה enhanced scanning של ECR מוסיף על הסריקה הבסיסית?" },
      options: [
        { en: "It signs images", he: "הוא חותם על images" },
        { en: "Continuous rescans via Amazon Inspector, including language packages, as new CVEs appear", he: "סריקות חוזרות ורציפות דרך Amazon Inspector, כולל חבילות של שפות, כשמופיעים CVEs חדשים" },
        { en: "It blocks pulls of vulnerable images automatically", he: "הוא חוסם אוטומטית pull של images פגיעים" },
        { en: "It is free", he: "הוא בחינם" }
      ],
      answer: 1,
      explain: { en: "Basic scanning runs on push (or manually). Enhanced scanning with Inspector rescans continuously; blocking is still your admission policy's job.", he: "הסריקה הבסיסית רצה ב-push (או ידנית). Enhanced scanning עם Inspector סורק שוב ברציפות. החסימה עדיין באחריות ה-admission policy שלך." }
    },
    {
      q: { en: "Which Azure DevOps concept maps to a reusable workflow (on: workflow_call) in GitHub Actions?", he: "איזה מושג של Azure DevOps ממופה ל-reusable workflow (on: workflow_call) ב-GitHub Actions?" },
      options: [
        { en: "Variable group", he: "Variable group" },
        { en: "Service connection", he: "Service connection" },
        { en: "Agent pool", he: "Agent pool" },
        { en: "A jobs or stages template", he: "Template של jobs או stages" }
      ],
      answer: 3,
      explain: { en: "Step templates map to composite actions; job/stage templates map to reusable workflows. Variable groups map to variables/secrets, service connections to OIDC, agent pools to runner groups.", he: "Templates של steps ממופים ל-composite actions, ו-templates של jobs או stages ממופים ל-reusable workflows. Variable groups הופכים ל-variables ו-secrets, service connections ל-OIDC, ו-agent pools ל-runner groups." }
    }
  ],
  related: ["cicd-github-actions", "cloud-cicd", "k8s-argocd", "k8s-argo-rollouts", "staff-supply-chain", "k8s-helm-gitops", "container-security"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "cloud-big3-services-compare",
  track: "cloud",
  order: 67,
  icon: "⚖️",
  level: 2,
  minutes: 16,
  title: { en: "AWS vs Azure vs GCP: Choosing Services Like an Architect", he: "AWS מול Azure מול GCP: לבחור שירותים כמו ארכיטקט" },
  tldr: {
    en: "The names map one-to-one; the models do not. AWS isolates with accounts and gives the widest, most granular toolbox. Azure organises everything under one Entra tenant with resource groups and wins wherever Microsoft identity, licences and enterprise integration matter. GCP has a global VPC, a simpler project model and the strongest data and analytics story. Choose per workload on hard requirements, team skills and total cost (egress and licences included), and say so in interviews.",
    he: "השמות ממופים אחד לאחד, המודלים לא. AWS מבודד עם accounts ונותן את ארגז הכלים הרחב והגרנולרי ביותר. Azure מארגן הכל תחת tenant אחד של Entra עם resource groups, ומנצח בכל מקום שבו ה-identity, הרישיונות והאינטגרציה הארגונית של Microsoft חשובים. ל-GCP יש VPC גלובלי, מודל projects פשוט יותר, והסיפור החזק ביותר ב-data ו-analytics. בוחרים לכל workload לפי דרישות קשיחות, כישורי הצוות ועלות כוללת (כולל egress ורישיונות), וככה גם עונים בראיון."
  },
  intro: {
    en: `<p>A new product is about to start, and the CTO asks one question: "AWS, Azure or Google?" You open a table that maps every service to its twin, EKS to AKS to GKE, S3 to Blob to Cloud Storage. Everything has a match, so the table says it makes no difference. Two months later the network team is building a transit layer that another cloud wouldn't have needed, and finance is asking about a line called "NAT".</p>
<p>The names match, the models behind them don't. In this lesson we go layer by layer, from accounts and networks through compute and data to the bill, and stop only where the difference would change your design. By the end you'll be able to answer the CTO, or an interviewer, with a decision instead of a preference.</p>`,
    he: `<p>מוצר חדש עומד להתחיל, וה-CTO שואל שאלה אחת: "AWS, Azure או Google?". אתה פותח טבלה שממפה כל שירות לתאום שלו: EKS מול AKS ו-GKE, וגם S3 מול Blob ו-Cloud Storage. לכל דבר יש מקבילה, אז לפי הטבלה זה לא משנה. חודשיים אחר כך צוות הרשת בונה שכבת transit שבענן אחר לא היו צריכים, ובכספים שואלים על שורה בשם "NAT".</p>
<p>השמות תואמים, המודלים שמאחוריהם לא. בשיעור הזה נעבור שכבה אחרי שכבה, מ-accounts ורשתות דרך compute ונתונים ועד החשבון, ונעצור רק איפה שההבדל ישנה לך את התכנון. בסוף תוכל לענות ל-CTO, או למראיין, עם החלטה ולא עם העדפה.</p>`
  },
  analogy: {
    en: "Three hotel chains with the same room types. One (AWS) gives every guest a separate building with its own keys and lets you customise every pipe. One (Azure) runs everything from one front desk that already knows every employee of your company. One (GCP) has a private underground train connecting all its hotels worldwide, so moving between cities never touches the street.",
    he: "שלוש רשתות מלונות עם אותם סוגי חדרים. אחת (AWS) נותנת לכל אורח בניין נפרד עם מפתחות משלו, ומאפשרת להתאים כל צינור. השנייה (Azure) מנהלת הכל מדלפק קבלה אחד שכבר מכיר כל עובד בחברה שלך. השלישית (GCP) מחזיקה רכבת תחתית פרטית שמחברת את כל המלונות שלה בעולם, כך שמעבר בין ערים אף פעם לא יוצא לרחוב."
  },
  sections: [
    {
      h: { en: "Org model and IAM: where the boundaries are", he: "מודל ארגוני ו-IAM: איפה הגבולות" },
      body: {
        en: `<p>Start with the question "if a team makes a terrible mistake, where does the damage stop?". Each cloud draws that line at a different level. It's the second row here:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Hierarchy</td><td>Organization → OUs → <strong>accounts</strong></td><td>Entra tenant → management groups → <strong>subscriptions</strong> → resource groups</td><td>Organization → folders → <strong>projects</strong></td></tr>
<tr><td>Hard isolation unit</td><td>Account (IAM, quotas, billing, blast radius)</td><td>Subscription (quotas, billing); RBAC scope can be narrower</td><td>Project (APIs enabled, quotas, billing)</td></tr>
<tr><td>Guardrails</td><td>SCPs and RCPs (resource control policies), Control Tower</td><td>Azure Policy (deny, audit, modify, deployIfNotExists)</td><td>Organization Policy constraints</td></tr>
<tr><td>Permission model</td><td>JSON policies on identities <em>and</em> resources; explicit deny wins; roles assumed via STS</td><td>Role assignment = principal + role definition + scope, inherited down; control plane vs data plane roles</td><td>Allow policies (bindings) on resources, inherited down; deny policies; IAM Conditions</td></tr>
<tr><td>Workload identity</td><td>IAM roles (instance profile, Pod Identity, IRSA)</td><td>Managed identities</td><td>Service accounts (avoid keys)</td></tr>
</table>
<p>If you come from Azure, the surprise on AWS is that there is no resource group. Lifecycle and ownership live in tags and in <em>separate accounts</em>, so a "landing zone" there means dozens to hundreds of accounts (see <a href="#/lesson/cloud-landing-zones">landing zones</a>). To work across two of them you need a role in account B that trusts account A, plus permission in A to call <code>sts:AssumeRole</code>.</p>
<p>If you come from AWS, the surprise on Azure is a 403. <code>Reader</code> or <code>Contributor</code> on a storage account lets you manage the account, but <em>not</em> read the blobs in it. For that you need a data-plane role such as <code>Storage Blob Data Reader</code>. Entra directory roles, such as Global Administrator, are yet another system, separate from Azure RBAC.</p>
<p>Inside those boundaries you put a network, and here the clouds differ even more.</p>`,
        he: `<p>התחל מהשאלה "אם צוות עושה טעות נוראית, איפה הנזק נעצר?". כל ענן מותח את הקו הזה ברמה אחרת. זו השורה השנייה כאן:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>היררכיה</td><td>Organization → OUs → <strong>accounts</strong></td><td>Entra tenant → management groups → <strong>subscriptions</strong> → resource groups</td><td>Organization → folders → <strong>projects</strong></td></tr>
<tr><td>יחידת הבידוד הקשיחה</td><td>Account (IAM, quotas, billing, blast radius)</td><td>Subscription (quotas, billing); ה-scope של RBAC יכול להיות צר יותר</td><td>Project (APIs מופעלים, quotas, billing)</td></tr>
<tr><td>Guardrails</td><td>SCPs ו-RCPs (resource control policies), Control Tower</td><td>Azure Policy (deny, audit, modify, deployIfNotExists)</td><td>Organization Policy constraints</td></tr>
<tr><td>מודל ההרשאות</td><td>JSON policies על identities <em>וגם</em> על משאבים; explicit deny מנצח; roles מתקבלים דרך STS</td><td>Role assignment = principal + role definition + scope, עובר בירושה למטה; roles של control plane מול data plane</td><td>Allow policies (bindings) על משאבים, בירושה למטה; deny policies; IAM Conditions</td></tr>
<tr><td>Workload identity</td><td>IAM roles (instance profile, Pod Identity, IRSA)</td><td>Managed identities</td><td>Service accounts (בלי keys)</td></tr>
</table>
<p>אם אתה מגיע מ-Azure, ההפתעה ב-AWS היא שאין resource group. מחזור החיים והבעלות יושבים ב-tags וב-<em>accounts נפרדים</em>, ולכן "landing zone" שם אומר עשרות עד מאות accounts (ראה את השיעור על <a href="#/lesson/cloud-landing-zones">landing zones</a>). כדי לעבוד בין שניים מהם צריך role ב-account B שסומך על account A, ועוד הרשאה ב-A לקרוא ל-<code>sts:AssumeRole</code>.</p>
<p>אם אתה מגיע מ-AWS, ההפתעה ב-Azure היא 403. ההרשאות <code>Reader</code> או <code>Contributor</code> על storage account מאפשרות לנהל את ה-account, אבל <em>לא</em> לקרוא את ה-blobs שבו. בשביל זה צריך role של data plane, כמו <code>Storage Blob Data Reader</code>. ה-roles של ה-directory ב-Entra, כמו Global Administrator, הם עוד מערכת, נפרדת מ-Azure RBAC.</p>
<p>בתוך הגבולות האלה שמים רשת, וכאן העננים שונים עוד יותר.</p>`
      }
    },
    {
      h: { en: "Networking: global VPC vs regional VPC/VNet", he: "רשת: VPC גלובלי מול VPC/VNet אזורי" },
      body: {
        en: `<p>Say the product has to run in two regions and the two sides must talk privately. How much do you have to build? The first two rows answer that:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Network scope</td><td>VPC is regional; subnets live in one AZ</td><td>VNet is regional; subnets span the region's zones</td><td>VPC is <strong>global</strong>; subnets are regional</td></tr>
<tr><td>Multi-region private connectivity</td><td>Inter-region peering, Transit Gateway peering, or Cloud WAN</td><td>Global VNet peering, Virtual WAN</td><td>Nothing to build: two regions in one VPC route privately</td></tr>
<tr><td>Sharing one network across teams</td><td>VPC sharing via RAM</td><td>Hub-and-spoke peering</td><td>Shared VPC (host project + service projects)</td></tr>
<tr><td>Global L7 load balancing</td><td>Regional ALB + CloudFront / Global Accelerator / Route 53 latency routing</td><td>Front Door (global), Application Gateway (regional)</td><td>Global external Application LB: one anycast IP, backends in many regions</td></tr>
<tr><td>Subnet gotcha</td><td>Plan one subnet per AZ per tier; IP exhaustion with VPC CNI</td><td>Some services need a dedicated, delegated subnet</td><td>Secondary ranges for GKE pods/services must be sized up front</td></tr>
</table>
<p>On GCP you build almost nothing. A multi-region active-active service can sit behind one global IP, in one VPC, with no transit layer. On AWS you assemble the same from regional pieces, and this is the transit work from our opening.</p>
<p>The extra work buys something. AWS regions are isolated by default, so a misconfiguration in one region's VPC can't touch another's. A global network is convenient, and a mistake in it is global too.</p>
<p>The network is there. What runs on it?</p>`,
        he: `<p>נניח שהמוצר חייב לרוץ בשני regions, ושני הצדדים צריכים לדבר באופן פרטי. כמה צריך לבנות? שתי השורות הראשונות עונות על זה:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>היקף הרשת</td><td>VPC אזורי; כל subnet יושב ב-AZ אחד</td><td>VNet אזורי; subnets מתפרשים על כל ה-zones ב-region</td><td>VPC <strong>גלובלי</strong>; subnets אזוריים</td></tr>
<tr><td>חיבור פרטי בין regions</td><td>Inter-region peering, peering בין Transit Gateways, או Cloud WAN</td><td>Global VNet peering, Virtual WAN</td><td>אין מה לבנות: שני regions באותו VPC מנותבים באופן פרטי</td></tr>
<tr><td>שיתוף רשת אחת בין צוותים</td><td>VPC sharing דרך RAM</td><td>Peering בתבנית hub-and-spoke</td><td>Shared VPC (host project ו-service projects)</td></tr>
<tr><td>Load balancing גלובלי ב-L7</td><td>ALB אזורי ועוד CloudFront / Global Accelerator / latency routing ב-Route 53</td><td>Front Door (גלובלי), Application Gateway (אזורי)</td><td>Global external Application LB: כתובת anycast אחת, backends בהרבה regions</td></tr>
<tr><td>מלכודת subnets</td><td>לתכנן subnet לכל AZ לכל שכבה; מיצוי IPs עם VPC CNI</td><td>חלק מהשירותים צריכים subnet ייעודי עם delegation</td><td>צריך לתכנן מראש את ה-secondary ranges של GKE ל-Pods ול-services</td></tr>
</table>
<p>ב-GCP לא בונים כמעט כלום. שירות active-active על כמה regions יכול לשבת מאחורי IP גלובלי אחד, ב-VPC אחד, בלי שכבת transit. ב-AWS מרכיבים את אותו דבר מחלקים אזוריים, וזו עבודת ה-transit מהפתיחה.</p>
<p>העבודה הנוספת קונה משהו. ה-regions של AWS מבודדים כברירת מחדל, ולכן טעות קונפיגורציה ב-VPC של region אחד לא יכולה לגעת באחר. רשת גלובלית היא נוחה, וגם טעות בה היא גלובלית.</p>
<p>הרשת קיימת. מה רץ עליה?</p>`
      }
    },
    {
      h: { en: "Compute: Kubernetes and serverless containers", he: "Compute: Kubernetes ו-containers בלי שרתים" },
      body: {
        en: `<p>If the answer is Kubernetes, the short version is that GKE is the most managed, AKS the most integrated with Entra, and EKS the one you assemble yourself most, with EKS Auto Mode closing the gap. The details are in <a href="#/lesson/cloud-managed-k8s-compare">managed Kubernetes compared</a>.</p>
<p>Many services don't need a cluster at all, only a place to run a container. Compare what you pay when nobody calls them, in the scale-to-zero row:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure Container Apps</th><th>Google Cloud Run</th></tr>
<tr><td>Main option</td><td>ECS on Fargate; <strong>ECS Express Mode</strong> as the simple path. App Runner closed to new customers on 30 April 2026 (existing users keep it, no new features)</td><td>Container Apps (consumption or dedicated workload profiles)</td><td>Cloud Run services and jobs</td></tr>
<tr><td>Scale to zero</td><td>Not for an ECS service by default (you pay for running tasks); Lambda (container images up to 10 GB, 30-minute limit) does</td><td>Yes, KEDA-based rules (HTTP, queue length, cron...)</td><td>Yes, request-driven; concurrency per instance (default 80 from the console, 80 × vCPUs from gcloud or Terraform, max 1000)</td></tr>
<tr><td>Strength</td><td>Deep VPC/IAM integration, any long-running workload, Spot capacity</td><td>Dapr, revisions with traffic split, event-driven scaling from Service Bus/Event Hubs</td><td>Fastest from container to HTTPS URL; GPUs; per-request billing</td></tr>
</table>
<p>So spiky HTTP or event-driven work with idle time leans towards Cloud Run or Container Apps. Steady, long-running services with tight VPC and IAM needs lean towards ECS/Fargate or EKS.</p>
<p>Containers are the easy part to move later. The data under them isn't.</p>`,
        he: `<p>אם התשובה היא Kubernetes, הגרסה הקצרה היא ש-GKE הכי מנוהל, AKS הכי משולב עם Entra, ואת EKS מרכיבים לבד יותר מכולם, כש-EKS Auto Mode מצמצם את הפער. הפרטים בשיעור על <a href="#/lesson/cloud-managed-k8s-compare">השוואת Kubernetes מנוהל</a>.</p>
<p>הרבה שירותים בכלל לא צריכים cluster, רק מקום להריץ בו container. השווה כמה משלמים כשאף אחד לא קורא להם, בשורה של scale to zero:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure Container Apps</th><th>Google Cloud Run</th></tr>
<tr><td>האפשרות המרכזית</td><td>ECS על Fargate; <strong>ECS Express Mode</strong> כמסלול הפשוט. App Runner נסגר ללקוחות חדשים ב-30 באפריל 2026 (לקוחות קיימים ממשיכים, בלי פיצ'רים חדשים)</td><td>Container Apps (consumption או workload profiles ייעודיים)</td><td>Cloud Run services ו-jobs</td></tr>
<tr><td>Scale to zero</td><td>לא ב-service של ECS כברירת מחדל (משלמים על tasks שרצים); Lambda כן (container images עד 10 GB, מגבלה של 30 דקות)</td><td>כן, חוקים מבוססי KEDA (HTTP, אורך תור, cron...)</td><td>כן, לפי בקשות; concurrency לכל instance (ברירת מחדל 80 מה-console, או 80 × vCPUs מ-gcloud ו-Terraform, מקסימום 1000)</td></tr>
<tr><td>החוזקה</td><td>אינטגרציה עמוקה ל-VPC ול-IAM, כל workload ארוך, קיבולת Spot</td><td>Dapr, revisions עם פיצול תעבורה, scaling מבוסס אירועים מ-Service Bus או Event Hubs</td><td>הדרך הכי מהירה מ-container ל-URL עם HTTPS; GPUs; חיוב לפי בקשה</td></tr>
</table>
<p>כלומר עבודה קופצנית ב-HTTP או מבוססת אירועים, עם זמן מת, נוטה ל-Cloud Run או ל-Container Apps. שירותים יציבים וארוכים, עם דרישות הדוקות של VPC ו-IAM, נוטים ל-ECS על Fargate או ל-EKS.</p>
<p>את ה-containers קל להעביר אחר כך. את הנתונים שמתחתיהם לא.</p>`
      }
    },
    {
      h: { en: "Databases and messaging: the choices that are hard to undo", he: "דאטאבייסים ו-messaging: הבחירות שקשה לבטל" },
      body: {
        en: `<p>This is where the clouds really have different products, not different names. Read the table with your own workload in mind, and mark the cells that you couldn't replace:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Relational flagship</td><td><strong>Aurora</strong> (MySQL/PostgreSQL): storage keeps 6 copies across 3 AZs, up to 15 read replicas, Serverless v2, Global Database; Aurora DSQL for distributed active-active</td><td><strong>Azure SQL</strong> (Hyperscale up to 128 TB; Managed Instance for near-full SQL Server compatibility); PostgreSQL Flexible Server</td><td><strong>Spanner</strong> (global, externally consistent via TrueTime, 99.999% multi-region SLA); <strong>AlloyDB</strong> (PostgreSQL-compatible, columnar engine); Cloud SQL</td></tr>
<tr><td>NoSQL / multi-model</td><td>DynamoDB (single-digit ms, global tables)</td><td><strong>Cosmos DB</strong>: several APIs, five consistency levels, multi-region writes, billed in RU/s</td><td>Firestore, Bigtable</td></tr>
<tr><td>Queue</td><td>SQS (standard, FIFO)</td><td><strong>Service Bus</strong>: queues and topics with sessions, transactions, dead-lettering, duplicate detection</td><td>Pub/Sub pull subscriptions (exactly-once option, ordering keys)</td></tr>
<tr><td>Fan-out / events</td><td>SNS, EventBridge (rules, Pipes, Scheduler)</td><td>Event Grid (push, CloudEvents, MQTT)</td><td>Pub/Sub topics (global), Eventarc</td></tr>
<tr><td>Streaming</td><td>Kinesis Data Streams, MSK (Kafka)</td><td>Event Hubs (Kafka-compatible endpoint, Capture)</td><td>Pub/Sub, Managed Service for Apache Kafka; Dataflow</td></tr>
<tr><td>Analytics</td><td>Redshift, Athena</td><td>Fabric / Synapse</td><td><strong>BigQuery</strong> (serverless, the strongest of the three for SQL analytics)</td></tr>
</table>
<p>Three of these cells start most of the arguments:</p>
<ul>
<li><strong>Service Bus and SQS.</strong> Service Bus is a richer enterprise broker, with sessions and transactions. A .NET shop that moves to AWS often needs SQS FIFO plus extra code, or Amazon MQ.</li>
<li><strong>Spanner.</strong> It gives strong consistency across the world. Elsewhere you approximate it with Aurora Global Database, whose replicas are asynchronous, or with DSQL.</li>
<li><strong>Cosmos DB and DynamoDB.</strong> Cosmos DB is billed in RU/s, which needs capacity planning. DynamoDB on-demand hides that from you.</li>
</ul>
<p>The event services have <a href="#/lesson/cloud-event-services">a lesson of their own</a>. What's left is the part that nobody puts on the architecture diagram: models, money and limits.</p>`,
        he: `<p>כאן לעננים יש באמת מוצרים שונים, ולא רק שמות שונים. קרא את הטבלה כשה-workload שלך בראש, וסמן את התאים שלא היית יכול להחליף:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>ספינת הדגל הרלציונית</td><td><strong>Aurora</strong> (MySQL/PostgreSQL): ה-storage שומר 6 עותקים על 3 AZs, עד 15 read replicas, Serverless v2, Global Database; ו-Aurora DSQL ל-active-active מבוזר</td><td><strong>Azure SQL</strong> (Hyperscale עד 128 TB; Managed Instance לתאימות כמעט מלאה ל-SQL Server); PostgreSQL Flexible Server</td><td><strong>Spanner</strong> (גלובלי, external consistency בזכות TrueTime, SLA של 99.999% ב-multi-region); <strong>AlloyDB</strong> (תואם PostgreSQL, עם columnar engine); Cloud SQL</td></tr>
<tr><td>NoSQL / multi-model</td><td>DynamoDB (latency של ms בודדות, global tables)</td><td><strong>Cosmos DB</strong>: כמה APIs, חמש רמות consistency, כתיבה בכמה regions, חיוב לפי RU/s</td><td>Firestore, Bigtable</td></tr>
<tr><td>תור</td><td>SQS (standard, FIFO)</td><td><strong>Service Bus</strong>: queues ו-topics עם sessions, transactions, dead-lettering וזיהוי כפילויות</td><td>Pull subscriptions של Pub/Sub (אפשרות exactly-once, ordering keys)</td></tr>
<tr><td>Fan-out ואירועים</td><td>SNS, EventBridge (rules, Pipes, Scheduler)</td><td>Event Grid (push, CloudEvents, MQTT)</td><td>Topics של Pub/Sub (גלובליים), Eventarc</td></tr>
<tr><td>Streaming</td><td>Kinesis Data Streams, MSK (Kafka)</td><td>Event Hubs (endpoint תואם Kafka, Capture)</td><td>Pub/Sub, Managed Service for Apache Kafka; Dataflow</td></tr>
<tr><td>Analytics</td><td>Redshift, Athena</td><td>Fabric / Synapse</td><td><strong>BigQuery</strong> (serverless, החזק מבין השלושה ל-analytics ב-SQL)</td></tr>
</table>
<p>רוב הוויכוחים מתחילים משלושה תאים:</p>
<ul>
<li><strong>Service Bus מול SQS.</strong> ה-Service Bus הוא broker ארגוני עשיר יותר, עם sessions ו-transactions. ארגון .NET שעובר ל-AWS צריך לא פעם SQS FIFO ועוד קוד, או Amazon MQ.</li>
<li><strong>Spanner.</strong> הוא נותן consistency חזקה בכל העולם. במקומות אחרים מתקרבים לזה עם Aurora Global Database, שה-replicas שלו אסינכרוניים, או עם DSQL.</li>
<li><strong>Cosmos DB מול DynamoDB.</strong> החיוב ב-Cosmos DB הוא לפי RU/s, וזה דורש תכנון קיבולת. DynamoDB במצב on-demand מסתיר את זה ממך.</li>
</ul>
<p>לשירותי האירועים יש <a href="#/lesson/cloud-event-services">שיעור משלהם</a>. נשאר החלק שאף אחד לא מצייר בדיאגרמה: מודלים, כסף ומגבלות.</p>`
      }
    },
    {
      h: { en: "AI platforms, the bill, and the limits you hit on launch day", he: "פלטפורמות AI, החשבון, והמגבלות שפוגשים ביום ההשקה" },
      body: {
        en: `<p>If the product has an AI feature, start from the model and not from the platform. The model you need, and its availability and quota in your region, usually decides more than any other row here:</p>
<table>
<tr><th></th><th>AWS Bedrock</th><th>Microsoft Foundry (formerly Azure AI Foundry)</th><th>Google Vertex AI (Agent Platform)</th></tr>
<tr><td>Signature models</td><td>Many vendors behind one API: Anthropic Claude, Meta Llama, Mistral, Amazon Nova and others</td><td>OpenAI's flagship models hosted first-party (Azure OpenAI), plus a large catalog of other models</td><td>Gemini first-party, Model Garden (including Claude and open models)</td></tr>
<tr><td>Platform pieces</td><td>Knowledge Bases (RAG), Guardrails, AgentCore for agent runtimes, provisioned throughput</td><td>Agent service, content safety, provisioned throughput units (PTU), data-zone deployments</td><td>Pipelines, feature store, TPUs, strongest for custom training</td></tr>
</table>
<p>Names move fast in this area. Microsoft announced the Foundry name at Ignite in November 2025, and Google's documentation now presents Vertex AI under the name Agent Platform.</p>
<p>Next, the bill. Four lines on it are big enough to change an architecture:</p>
<ul>
<li><strong>Internet egress:</strong> AWS and Azure include the first 100 GB a month, then charge roughly $0.09/GB in the first tiers. GCP prices depend on the network tier, Premium or Standard. All three waive egress for customers who leave completely, on request.</li>
<li><strong>Cross-AZ traffic:</strong> AWS and GCP charge about $0.01/GB in each direction between zones, so a chatty service spread over 3 AZs pays for every hop. Azure doesn't charge for traffic between zones in a region.</li>
<li><strong>NAT:</strong> this is the line finance asked about. An AWS NAT Gateway bills by the hour and by the GB (about $0.045 each in us-east-1), and pulling images through it is a classic surprise. Use VPC endpoints for S3 and ECR. More in <a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>.</li>
<li><strong>Discounts:</strong> AWS has Savings Plans and RIs. Azure has reservations, a savings plan and <strong>Azure Hybrid Benefit</strong>, which reuses existing Windows Server and SQL Server licences and often decides the matter for Microsoft-heavy shops. GCP applies sustained-use discounts automatically to some machine families, and sells committed-use discounts.</li>
</ul>
<p>Limits come next. New AWS accounts start with low EC2 vCPU quotas per instance family. Azure has vCPU quotas per subscription, region and VM family, <em>and</em> separate capacity constraints, so an approved quota doesn't guarantee that you get the machines, GPUs especially. GCP quotas are per project and region. Ask for increases days before a launch, and use capacity reservations for critical events. Response times depend on the paid support tier, so check the current plans and prices.</p>
<p>For data residency in Israel, all three have a Tel Aviv region: AWS <code>il-central-1</code>, Azure Israel Central and GCP <code>me-west1</code>. Not every service exists in each, so check the list before you commit.</p>
<p>That's every layer. Time to answer the CTO.</p>`,
        he: `<p>אם יש במוצר פיצ'ר AI, התחל מהמודל ולא מהפלטפורמה. המודל שאתה צריך, והזמינות וה-quota שלו ב-region שלך, מכריעים בדרך כלל יותר מכל שורה אחרת כאן:</p>
<table>
<tr><th></th><th>AWS Bedrock</th><th>Microsoft Foundry (לשעבר Azure AI Foundry)</th><th>Google Vertex AI (Agent Platform)</th></tr>
<tr><td>מודלים בולטים</td><td>הרבה ספקים מאחורי API אחד: Anthropic Claude, Meta Llama, Mistral, Amazon Nova ועוד</td><td>מודלי הדגל של OpenAI באירוח first-party (Azure OpenAI), ועוד קטלוג גדול של מודלים אחרים</td><td>Gemini באירוח first-party, Model Garden (כולל Claude ומודלים פתוחים)</td></tr>
<tr><td>רכיבי הפלטפורמה</td><td>Knowledge Bases (RAG), Guardrails, AgentCore להרצת agents, provisioned throughput</td><td>Agent service, content safety, provisioned throughput units (PTU), פריסות data-zone</td><td>Pipelines, feature store, TPUs, הכי חזק לאימון מותאם</td></tr>
</table>
<p>השמות בתחום הזה משתנים מהר. Microsoft הכריזו על השם Foundry ב-Ignite בנובמבר 2025, והתיעוד של Google מציג היום את Vertex AI תחת השם Agent Platform.</p>
<p>עכשיו החשבון. ארבע שורות בו גדולות מספיק כדי לשנות ארכיטקטורה:</p>
<ul>
<li><strong>Egress לאינטרנט:</strong> ב-AWS וב-Azure ה-100 GB הראשונים בחודש כלולים, ואחר כך משלמים בערך $0.09 ל-GB במדרגות הראשונות. ב-GCP המחיר תלוי ב-network tier, Premium או Standard. שלושתם מוותרים על egress ללקוחות שעוזבים לגמרי, לפי בקשה.</li>
<li><strong>תעבורה בין AZs:</strong> AWS ו-GCP גובים בערך $0.01 ל-GB בכל כיוון בין zones, ולכן שירות פטפטן שפרוס על 3 AZs משלם על כל קפיצה. Azure לא מחייב על תעבורה בין zones בתוך region.</li>
<li><strong>NAT:</strong> זו השורה ששאלו עליה בכספים. NAT Gateway ב-AWS מחייב לפי שעה ולפי GB (בערך $0.045 לכל אחד ב-us-east-1), ומשיכת images דרכו היא הפתעה קלאסית. השתמש ב-VPC endpoints ל-S3 ול-ECR. עוד על זה בשיעור על <a href="#/lesson/cloud-data-transfer-costs">עלויות העברת נתונים</a>.</li>
<li><strong>הנחות:</strong> ב-AWS יש Savings Plans ו-RIs. ב-Azure יש reservations, savings plan ו-<strong>Azure Hybrid Benefit</strong>, שמנצל רישיונות קיימים של Windows Server ו-SQL Server, ובארגונים כבדי Microsoft הוא לא פעם מה שמכריע. ב-GCP יש sustained-use discounts שמוחלים אוטומטית על חלק ממשפחות המכונות, ואפשר לקנות committed-use discounts.</li>
</ul>
<p>אחרי הכסף באות המגבלות. accounts חדשים ב-AWS מתחילים עם quotas נמוכים של vCPU ב-EC2 לכל משפחת instances. ב-Azure יש quotas של vCPU לכל subscription, region ומשפחת VM, <em>ובנפרד</em> מגבלות קיבולת, ולכן quota שאושר לא מבטיח שתקבל את המכונות, במיוחד ב-GPUs. ב-GCP ה-quotas הם לכל project ו-region. בקש הגדלות כמה ימים לפני ההשקה, והשתמש ב-capacity reservations לאירועים קריטיים. זמני התגובה תלויים בתוכנית ה-support שקנית, אז בדוק את התוכניות והמחירים העדכניים.</p>
<p>בשביל data residency בישראל, לשלושתם יש region בתל אביב: <code>il-central-1</code> ב-AWS, Israel Central ב-Azure ו-<code>me-west1</code> ב-GCP. לא כל שירות קיים בכל אחד מהם, אז בדוק את הרשימה לפני שאתה מתחייב.</p>
<p>אלה כל השכבות. הגיע הזמן לענות ל-CTO.</p>`
      }
    },
    {
      h: { en: "Answering \"why AWS and not Azure?\"", he: "איך עונים על \"למה AWS ולא Azure?\"" },
      body: {
        en: `<p>First, a summary of where each cloud is strongest. The third column matters as much as the second, because an answer that names no weakness sounds like marketing:</p>
<table>
<tr><th>Cloud</th><th>Strongest when you need</th><th>Watch out for</th></tr>
<tr><td>AWS</td><td>Breadth and depth of services, granular IAM, account-level isolation, the largest ecosystem and hiring pool, mature serverless and data services</td><td>Many ways to do one thing; networking costs (NAT, cross-AZ); you assemble more pieces yourself</td></tr>
<tr><td>Azure</td><td>Entra ID everywhere, Microsoft 365 and Windows/.NET/SQL Server estates, licence reuse, hybrid (Arc), enterprise procurement, OpenAI models</td><td>Regional capacity constraints, two permission systems (Entra roles and Azure RBAC), service maturity varies</td></tr>
<tr><td>GCP</td><td>BigQuery and data/ML, global network and load balancing, GKE, Spanner, a simpler project model</td><td>Smaller enterprise footprint and hiring pool, fewer niche services</td></tr>
</table>
<p>The answer itself, to a CTO or in an interview, never bashes a cloud. It shows how you decided, in four parts:</p>
<ol>
<li><strong>Context first:</strong> "It depends on the workload and the organisation. Here is how I decided last time."</li>
<li><strong>Hard requirements:</strong> region and data residency, a specific managed service (Aurora, a certain model in Bedrock), compliance, latency to customers.</li>
<li><strong>People and ecosystem:</strong> team skills, the identity system already in place (Entra pushes towards Azure), the SaaS and tooling around it, hiring.</li>
<li><strong>Total cost and risk:</strong> commitments and credits, licence reuse (Hybrid Benefit can flip the math), egress patterns, support and capacity.</li>
</ol>
<blockquote>💡 Example: "For a Kubernetes-heavy SaaS with a data team on Postgres and an AI feature built on a model available in Bedrock, I'd pick AWS: EKS plus Karpenter, Aurora, Bedrock in the same IAM model, and the larger pool of engineers who know it. If the customer base were Microsoft enterprises requiring Entra integration and the workload ran on SQL Server, Azure would win on identity and licences. I've worked in both, and the core skills transfer: IaC, OIDC federation, network design, cost control."</blockquote>
<p>Now put the mapping table from the opening next to this answer. The table says which service is called what. The decision came from elsewhere: where the isolation line runs, who builds the network between regions, which database you can't replace, and what the traffic costs. Remember that order, requirements, then people, then cost. For the plain name-to-name table, keep <a href="#/lesson/cloud-provider-map">the provider map</a> at hand.</p>`,
        he: `<p>קודם סיכום: איפה כל ענן הכי חזק. העמודה השלישית חשובה לא פחות מהשנייה, כי תשובה בלי אף חולשה נשמעת כמו שיווק:</p>
<table>
<tr><th>ענן</th><th>הכי חזק כשצריך</th><th>להיזהר מ-</th></tr>
<tr><td>AWS</td><td>רוחב ועומק של שירותים, IAM גרנולרי, בידוד ברמת account, האקוסיסטם ומאגר המגייסים הגדולים ביותר, serverless ושירותי data בשלים</td><td>הרבה דרכים לעשות דבר אחד; עלויות רשת (NAT, בין AZs); מרכיבים יותר חלקים לבד</td></tr>
<tr><td>Azure</td><td>Entra ID בכל מקום, סביבות Microsoft 365 ו-Windows/.NET/SQL Server, שימוש חוזר ברישיונות, hybrid (Arc), רכש ארגוני, מודלים של OpenAI</td><td>מגבלות קיבולת אזוריות, שתי מערכות הרשאות (roles של Entra ו-Azure RBAC), בשלות שירותים לא אחידה</td></tr>
<tr><td>GCP</td><td>BigQuery ו-data/ML, רשת ו-load balancing גלובליים, GKE, Spanner, מודל projects פשוט יותר</td><td>נוכחות ארגונית ומאגר מגייסים קטנים יותר, פחות שירותי נישה</td></tr>
</table>
<p>התשובה עצמה, ל-CTO או בראיון, אף פעם לא משמיצה ענן. היא מראה איך החלטת, בארבעה חלקים:</p>
<ol>
<li><strong>קודם הקשר:</strong> "זה תלוי ב-workload ובארגון. ככה החלטתי בפעם האחרונה."</li>
<li><strong>דרישות קשיחות:</strong> region ו-data residency, שירות מנוהל ספציפי (Aurora, מודל מסוים ב-Bedrock), compliance, latency ללקוחות.</li>
<li><strong>אנשים ואקוסיסטם:</strong> הכישורים של הצוות, מערכת ה-identity שכבר קיימת (Entra דוחף ל-Azure), ה-SaaS והכלים מסביב, גיוס.</li>
<li><strong>עלות כוללת וסיכון:</strong> התחייבויות וקרדיטים, שימוש חוזר ברישיונות (Hybrid Benefit יכול להפוך את החשבון), דפוסי egress, support וקיבולת.</li>
</ol>
<blockquote>💡 דוגמה: "ל-SaaS שכבד על Kubernetes, עם צוות data על Postgres ופיצ'ר AI שבנוי על מודל שזמין ב-Bedrock, הייתי בוחר AWS: EKS עם Karpenter, Aurora, ו-Bedrock באותו מודל IAM, ועוד מאגר גדול יותר של מהנדסים שמכירים אותו. אם בסיס הלקוחות היה ארגוני Microsoft שדורשים אינטגרציה עם Entra, וה-workload היה רץ על SQL Server, Azure היה מנצח בגלל identity ורישיונות. עבדתי בשניהם, והכישורים המרכזיים עוברים: IaC, OIDC federation, תכנון רשת ושליטה בעלויות."</blockquote>
<p>עכשיו שים את טבלת המיפוי מהפתיחה ליד התשובה הזאת. הטבלה אומרת איך קוראים לכל שירות. ההחלטה באה ממקום אחר: איפה עובר קו הבידוד, מי בונה את הרשת בין ה-regions, איזה database אי אפשר להחליף, וכמה עולה התעבורה. זכור את הסדר: דרישות, אחר כך אנשים, אחר כך עלות. לטבלה הפשוטה של שם מול שם, שמור בהישג יד את <a href="#/lesson/cloud-provider-map">מפת הספקים</a>.</p>`
      }
    }
  ],
  diagram: "AWS:   Org -> OU -> Account(VPC per region, subnet per AZ)          isolation = account\nAzure: Tenant -> MG -> Subscription -> Resource group (VNet per region) isolation = subscription\nGCP:   Org -> Folder -> Project ---- global VPC (subnet per region)    isolation = project",
  handsOn: [
    { cmd: "aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A --query 'Quota.Value'", what: { en: "Read your account's vCPU quota for On-Demand standard (A, C, D, H, I, M, R, T, Z) instances in the current region; new accounts are often surprisingly low.", he: "קורא את ה-quota של vCPU ב-account שלך ל-instances רגילים מסוג On-Demand (A, C, D, H, I, M, R, T, Z) ב-region הנוכחי. ב-accounts חדשים הוא לא פעם נמוך באופן מפתיע." } },
    { cmd: "az vm list-usage --location israelcentral -o table | grep -i 'Total Regional vCPUs\\|DSv5'", what: { en: "Azure: per-region vCPU quota and current use per VM family in your subscription.", he: "ב-Azure: ה-quota של vCPU לכל region, והשימוש הנוכחי לכל משפחת VM ב-subscription שלך." } },
    { cmd: "gcloud compute networks subnets list --network default --format='table(name,region,ipCidrRange)'", what: { en: "See one GCP VPC with subnets in many regions; the global VPC in one command.", he: "רואים VPC אחד של GCP עם subnets בהרבה regions. ה-VPC הגלובלי בפקודה אחת." } },
    { cmd: "aws ssm get-parameters-by-path --path /aws/service/global-infrastructure/regions/il-central-1/services --query 'Parameters[].Value' --output text", what: { en: "List which AWS services are available in the Tel Aviv region before you design around one.", he: "מציג אילו שירותי AWS זמינים ב-region של תל אביב, לפני שאתה מתכנן סביב שירות מסוים." } }
  ],
  mnemonic: {
    en: "Accounts, Tenant, Projects: AWS isolates by account, Azure organises by tenant and resource group, GCP connects the world in one VPC. Choose on Requirements, People, Cost (RPC).",
    he: "Accounts, Tenant, Projects: AWS מבודד לפי account, Azure מארגן לפי tenant ו-resource group, ו-GCP מחבר את העולם ב-VPC אחד. בוחרים לפי דרישות, אנשים ועלות."
  },
  pitfalls: [
    { en: "Assuming an AWS VPC spans regions like a GCP VPC. It does not; multi-region on AWS needs peering, Transit Gateway or Cloud WAN, and non-overlapping CIDRs planned from day one.", he: "להניח ש-VPC של AWS מתפרש על כמה regions כמו VPC של GCP. הוא לא. multi-region ב-AWS דורש peering, Transit Gateway או Cloud WAN, ותכנון CIDRs שלא חופפים מהיום הראשון." },
    { en: "Granting Contributor on an Azure storage account and expecting the app to read blobs. Control-plane roles do not grant data access; assign Storage Blob Data Reader/Contributor.", he: "לתת Contributor על storage account ב-Azure ולצפות שהאפליקציה תקרא blobs. roles של control plane לא נותנים גישה לנתונים. צריך להקצות Storage Blob Data Reader או Contributor." },
    { en: "Comparing list prices of compute only. Egress, cross-AZ traffic, NAT processing and licence reuse often decide the total; model the traffic pattern, not just the VMs.", he: "להשוות רק מחירון של compute. egress, תעבורה בין AZs, עיבוד ב-NAT ושימוש חוזר ברישיונות הם לא פעם מה שמכריע את הסכום. תמדל את דפוסי התעבורה, לא רק את ה-VMs." },
    { en: "Starting a new AWS project on App Runner because an older tutorial uses it. It closed to new customers on 30 April 2026; use ECS Express Mode, ECS on Fargate or Lambda.", he: "להתחיל פרויקט חדש ב-AWS על App Runner כי מדריך ישן משתמש בו. הוא נסגר ללקוחות חדשים ב-30 באפריל 2026. תשתמש ב-ECS Express Mode, ב-ECS על Fargate או ב-Lambda." }
  ],
  interview: [
    {
      q: { en: "Why would you choose AWS over Azure for a new platform?", he: "למה היית בוחר AWS ולא Azure לפלטפורמה חדשה?" },
      a: { en: "It depends on requirements, so I frame it as a decision: hard constraints (regions, residency, a must-have service), people (team skills, identity system, hiring), ecosystem, and total cost including egress, commitments and licences. For a cloud-native Kubernetes SaaS with Postgres and an AI feature I'd lean AWS for EKS plus Karpenter, Aurora, Bedrock and one IAM model, and account-level isolation for blast radius. If the company is an Entra and SQL Server shop selling to Microsoft enterprises, Azure's identity integration and Hybrid Benefit often win. The skills transfer either way.", he: "זה תלוי בדרישות, אז אני מציג את זה כהחלטה: אילוצים קשיחים (regions, residency, שירות שחייבים), אנשים (כישורי הצוות, מערכת ה-identity, גיוס), אקוסיסטם, ועלות כוללת כולל egress, התחייבויות ורישיונות. ל-SaaS מבוסס Kubernetes עם Postgres ופיצ'ר AI הייתי נוטה ל-AWS: EKS עם Karpenter, Aurora, Bedrock ומודל IAM אחד, ובידוד ברמת account בשביל ה-blast radius. אם החברה בנויה על Entra ו-SQL Server ומוכרת לארגוני Microsoft, האינטגרציה של Azure עם ה-identity ו-Hybrid Benefit מנצחים לא פעם. הכישורים עוברים בשני הכיוונים." }
    },
    {
      q: { en: "You need an active-active service in two regions with private connectivity between them. How does the design differ on GCP and AWS?", he: "צריך שירות active-active בשני regions עם חיבור פרטי ביניהם. במה התכנון שונה בין GCP ל-AWS?" },
      a: { en: "On GCP one global VPC already routes privately between regional subnets, and a global external Application Load Balancer gives one anycast IP with backends in both regions; the data layer could be Spanner for global consistency. On AWS each region has its own VPC with non-overlapping CIDRs, connected by inter-region peering or Transit Gateway peering; global entry is Route 53 latency or failover routing, or Global Accelerator, in front of regional ALBs; data is Aurora Global Database (async, one writer) or DynamoDB global tables or DSQL. More pieces on AWS, but stronger regional isolation.", he: "ב-GCP, VPC גלובלי אחד כבר מנתב באופן פרטי בין subnets אזוריים, ו-Global external Application Load Balancer נותן IP anycast אחד עם backends בשני ה-regions. שכבת הנתונים יכולה להיות Spanner בשביל consistency גלובלית. ב-AWS לכל region יש VPC משלו עם CIDRs שלא חופפים, שמחוברים ב-inter-region peering או peering בין Transit Gateways. הכניסה הגלובלית היא latency או failover routing ב-Route 53, או Global Accelerator, מול ALBs אזוריים. הנתונים ב-Aurora Global Database (אסינכרוני, writer אחד), ב-global tables של DynamoDB או ב-DSQL. יותר חלקים ב-AWS, אבל בידוד אזורי חזק יותר." }
    }
  ],
  quiz: [
    {
      q: { en: "Which cloud's VPC is a global resource with regional subnets?", he: "באיזה ענן ה-VPC הוא משאב גלובלי עם subnets אזוריים?" },
      options: [
        { en: "AWS", he: "AWS" },
        { en: "Azure", he: "Azure" },
        { en: "GCP", he: "GCP" },
        { en: "All three", he: "כל השלושה" }
      ],
      answer: 2,
      explain: { en: "GCP VPCs are global; AWS VPCs and Azure VNets are regional.", he: "VPC ב-GCP הוא גלובלי; VPC ב-AWS ו-VNet ב-Azure הם אזוריים." }
    },
    {
      q: { en: "An app with the Contributor role on an Azure storage account gets 403 reading a blob. Why?", he: "אפליקציה עם role של Contributor על storage account ב-Azure מקבלת 403 כשהיא קוראת blob. למה?" },
      options: [
        { en: "Contributor is a control-plane role; blob reads need a data-plane role such as Storage Blob Data Reader", he: "Contributor הוא role של control plane; קריאת blobs דורשת role של data plane כמו Storage Blob Data Reader" },
        { en: "Role assignments take 24 hours", he: "Role assignments לוקחים 24 שעות" },
        { en: "Blobs can only be read with account keys", he: "אפשר לקרוא blobs רק עם account keys" },
        { en: "Contributor is denied by default on storage", he: "Contributor חסום כברירת מחדל על storage" }
      ],
      answer: 0,
      explain: { en: "Azure splits management (control plane) from data access (data plane). Propagation can take minutes, not 24 hours.", he: "Azure מפריד בין ניהול (control plane) לגישה לנתונים (data plane). ההתפשטות יכולה לקחת דקות, לא 24 שעות." }
    },
    {
      q: { en: "What happened to AWS App Runner in 2026?", he: "מה קרה ל-AWS App Runner ב-2026?" },
      options: [
        { en: "It was shut down for everyone", he: "הוא נסגר לכולם" },
        { en: "It closed to new customers on 30 April 2026; existing customers continue, with ECS Express Mode recommended instead", he: "הוא נסגר ללקוחות חדשים ב-30 באפריל 2026; לקוחות קיימים ממשיכים, ו-ECS Express Mode מומלץ במקומו" },
        { en: "It was merged into Lambda", he: "הוא אוחד לתוך Lambda" },
        { en: "Nothing changed", he: "שום דבר לא השתנה" }
      ],
      answer: 1,
      explain: { en: "AWS's availability notice closes App Runner to new customers without a shutdown date and points to ECS Express Mode.", he: "הודעת הזמינות של AWS סוגרת את App Runner ללקוחות חדשים בלי תאריך כיבוי, ומפנה ל-ECS Express Mode." }
    },
    {
      q: { en: "For a Microsoft-heavy enterprise with many SQL Server and Windows Server licences, which factor most often tips the cost comparison toward Azure?", he: "בארגון כבד Microsoft עם הרבה רישיונות של SQL Server ו-Windows Server, איזה גורם מטה לרוב את השוואת העלויות לטובת Azure?" },
      options: [
        { en: "Free internet egress", he: "Egress חינמי לאינטרנט" },
        { en: "Sustained-use discounts", he: "Sustained-use discounts" },
        { en: "Azure Hybrid Benefit (reusing existing licences)", he: "Azure Hybrid Benefit (שימוש חוזר ברישיונות קיימים)" },
        { en: "Lower control-plane fees for AKS", he: "עלויות נמוכות יותר ל-control plane של AKS" }
      ],
      answer: 2,
      explain: { en: "Hybrid Benefit lets you apply existing licences to Azure VMs and SQL, removing a large licence component of the price. Sustained-use discounts are a GCP feature.", he: "Hybrid Benefit מאפשר להחיל רישיונות קיימים על VMs ועל SQL ב-Azure, וכך יורד רכיב רישוי גדול מהמחיר. Sustained-use discounts הם פיצ'ר של GCP." }
    }
  ],
  related: ["cloud-provider-map", "cloud-managed-k8s-compare", "cloud-landing-zones", "cloud-data-transfer-costs", "cloud-event-services", "cloud-aws-iam-deep", "cloud-serverless", "cloud-commitments"]
});

/* ------------------------------------------------------------------ */
[
  ["CDKTF", "CDK for Terraform: wrote Terraform configs in TypeScript/Python and synthesized JSON. HashiCorp deprecated and archived it on 10 December 2025; the exit is cdktf synth --hcl to plain HCL, or a move to Pulumi.", "CDK for Terraform: כתיבת קונפיגורציה של Terraform ב-TypeScript או Python ויצירת JSON. HashiCorp סימנו אותו deprecated והעבירו ל-archive ב-10 בדצמבר 2025. היציאה היא cdktf synth --hcl ל-HCL רגיל, או מעבר ל-Pulumi.", "iac-side-by-side"],
  ["Deployment stack", "Azure resource that tracks a managed set of resources from a Bicep/ARM deployment, deletes or detaches resources removed from the template (actionOnUnmanage) and can deny out-of-band changes.", "משאב ב-Azure שעוקב אחרי סט מנוהל של משאבים מ-deployment של Bicep או ARM. הוא מוחק או מנתק משאבים שהוסרו מה-template (actionOnUnmanage), ויכול לחסום שינויים מבחוץ.", "iac-side-by-side"],
  ["use_lockfile", "Terraform S3 backend option (GA in 1.11) that locks state with a .tflock object written by an S3 conditional write, replacing the deprecated DynamoDB lock table.", "אפשרות ב-backend של S3 ב-Terraform (GA מגרסה 1.11) שנועלת את ה-state עם אובייקט .tflock שנכתב ב-conditional write של S3. מחליפה את טבלת ה-lock של DynamoDB, שסומנה deprecated.", "terraform-production-workflow"],
  ["Terragrunt", "Thin wrapper around Terraform/OpenTofu that generates backend config per directory, passes outputs between states with dependency blocks and runs commands across a tree of states.", "Wrapper דק מעל Terraform או OpenTofu. מייצר קונפיגורציית backend לכל תיקייה, מעביר outputs בין states עם בלוקים של dependency, ומריץ פקודות על עץ שלם של states.", "terraform-production-workflow"],
  ["Argo CD Image Updater", "Argo CD add-on that watches a container registry for new images matching a policy and writes the new tag or digest back to Git (or to the Application) so Argo CD deploys it.", "תוסף ל-Argo CD שעוקב אחרי container registry, מזהה images חדשים שתואמים ל-policy, וכותב את ה-tag או ה-digest החדש חזרה ל-Git (או ל-Application) כדי ש-Argo CD יפרוס אותו.", "cicd-aws-eks-pipeline"],
  ["Global VPC", "GCP's network model: one VPC spans all regions with regional subnets, so VMs in different regions talk over private IPs with no peering or transit layer.", "מודל הרשת של GCP: VPC אחד מתפרש על כל ה-regions עם subnets אזוריים, כך ש-VMs ב-regions שונים מדברים ב-IPs פרטיים בלי peering ובלי שכבת transit.", "cloud-big3-services-compare"]
].forEach(([term, en, he, lesson]) => window.INFRA.glossary.push({ term, track: "cloud", def: { en, he }, lesson }));
