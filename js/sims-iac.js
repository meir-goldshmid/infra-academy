/* IaC explorer: the same resource in Terraform, Bicep, ARM, CloudFormation, gcloud and Infrastructure Manager,
   a syntax Rosetta stone, "what happens when..." lifecycle answers per tool, and a cross-cloud service map. */
(function () {
  "use strict";
  const I = window.INFRA;
  I.sims = I.sims || {};
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = (H) => (en, he) => H.lang === "he" ? he : en;
  const B = (en, he) => ({ en, he });

  // ---------------------------------------------------------------- tools
  const TOOLS = {
    tf: { name: "Terraform / OpenTofu", clouds: ["aws", "azure", "gcp"], lang: "HCL", style: B("Declarative, multi-cloud, needs a state file", "דקלרטיבי, multi-cloud, צריך קובץ state"),
      preview: "terraform plan -out=tfplan", apply: "terraform apply tfplan", destroy: "terraform destroy",
      state: B("A state file in a remote backend (S3, Azure Blob or GCS) with locking. It can contain secrets: encrypt it and restrict access.", "קובץ state ב-backend מרוחק (S3, Azure Blob או GCS) עם נעילה. הוא יכול להכיל סודות: להצפין ולהגביל גישה.") },
    cfn: { name: "CloudFormation", clouds: ["aws"], lang: "YAML", style: B("Declarative, AWS-only, AWS keeps the state in the stack", "דקלרטיבי, AWS בלבד, ה-state נשמר אצל AWS ב-stack"),
      preview: "aws cloudformation create-change-set --stack-name app --change-set-name pr-42 --template-body file://app.yaml\naws cloudformation describe-change-set --stack-name app --change-set-name pr-42",
      apply: "aws cloudformation deploy --stack-name app --template-file app.yaml --parameter-overrides Env=prod", destroy: "aws cloudformation delete-stack --stack-name app",
      state: B("No file to manage: the stack itself is the state, kept by AWS. A failed update rolls back automatically.", "אין קובץ לנהל: ה-stack עצמו הוא ה-state, ו-AWS שומרת אותו. עדכון שנכשל עושה rollback אוטומטי.") },
    bicep: { name: "Bicep", clouds: ["azure"], lang: "Bicep", style: B("Declarative, Azure-only, compiles to ARM JSON", "דקלרטיבי, Azure בלבד, מתקמפל ל-ARM JSON"),
      preview: "az deployment group what-if -g rg-app -f main.bicep -p env=prod", apply: "az deployment group create -g rg-app -f main.bicep -p env=prod",
      destroy: "# with a deployment stack:\naz stack group delete -n app -g rg-app --action-on-unmanage deleteAll\n# or simply: az group delete -n rg-app",
      state: B("No state file. Azure Resource Manager is the source of truth; each deployment is kept in the resource group's deployment history.", "אין קובץ state. Azure Resource Manager הוא מקור האמת, וכל deployment נשמר בהיסטוריית ה-deployments של ה-resource group.") },
    arm: { name: "ARM template (JSON)", clouds: ["azure"], lang: "JSON", style: B("Declarative JSON, what Bicep compiles into", "JSON דקלרטיבי, מה ש-Bicep מתקמפל אליו"),
      preview: "az deployment group what-if -g rg-app --template-file azuredeploy.json --parameters @azuredeploy.parameters.json",
      apply: "az deployment group create -g rg-app --template-file azuredeploy.json --parameters @azuredeploy.parameters.json --mode Incremental",
      destroy: "# ARM has no 'destroy': delete the resources or the resource group\naz group delete -n rg-app",
      state: B("Same as Bicep: no state file, Azure is the truth. Mode Incremental (default) never deletes; Complete deletes what isn't in the template.", "כמו Bicep: אין קובץ state, Azure הוא האמת. מצב Incremental (ברירת המחדל) לא מוחק אף פעם; Complete מוחק את מה שלא נמצא ב-template.") },
    gcloud: { name: "gcloud CLI (imperative)", clouds: ["gcp"], lang: "Shell", style: B("Imperative: each command acts right away. Shown for contrast", "אימפרטיבי: כל פקודה פועלת מיד. מוצג להשוואה"),
      preview: "# none: there is no plan, every command changes the cloud immediately", apply: "bash create.sh", destroy: "gcloud compute instances delete app-1 --zone=europe-west1-b   # one delete per resource, in reverse order",
      state: B("No state and no desired-state file. Running the script twice fails on 'already exists'; nobody notices drift.", "אין state ואין קובץ מצב רצוי. הרצה שנייה של הסקריפט נכשלת על 'already exists', ואף אחד לא שם לב ל-drift.") },
    im: { name: "Infrastructure Manager", clouds: ["gcp"], lang: "HCL", style: B("Google-managed Terraform runs (the same .tf code)", "הרצות Terraform מנוהלות על ידי Google (אותו קוד Terraform)"),
      preview: "gcloud infra-manager previews create projects/PROJECT/locations/us-central1/previews/pr-42 \\\n  --service-account=projects/PROJECT/serviceAccounts/im-sa@PROJECT.iam.gserviceaccount.com --local-source=.",
      apply: "gcloud infra-manager deployments apply projects/PROJECT/locations/us-central1/deployments/app \\\n  --service-account=projects/PROJECT/serviceAccounts/im-sa@PROJECT.iam.gserviceaccount.com --local-source=.",
      destroy: "gcloud infra-manager deployments delete projects/PROJECT/locations/us-central1/deployments/app",
      state: B("Terraform state, stored and locked by Google for you. Google's native IaC today; Deployment Manager is deprecated.", "Terraform state ש-Google שומרת ונועלת בשבילך. זה ה-IaC המקורי של Google היום; Deployment Manager הוצא משימוש.") }
  };

  // ---------------------------------------------------------------- code: resource -> cloud -> tool
  const RES = {
    bucket: { icon: "🪣", name: B("Object storage bucket", "Bucket לאחסון אובייקטים") },
    network: { icon: "🌐", name: B("Network + subnet + firewall rule", "רשת + subnet + חוק firewall") },
    vm: { icon: "🖥️", name: B("Linux VM (private, no public IP)", "VM של Linux (פרטי, בלי IP ציבורי)") },
    k8s: { icon: "☸️", name: B("Managed Kubernetes cluster", "Cluster של Kubernetes מנוהל") }
  };
  const CLOUDS = { aws: "AWS", azure: "Azure", gcp: "Google Cloud" };

  const CODE = {
    bucket: {
      aws: {
        tf: `resource "aws_s3_bucket" "logs" {
  bucket = "acme-prod-logs-eu-west-1"   # globally unique name
  tags   = { env = "prod" }
}

# Since provider v4 every bucket setting is its own resource
resource "aws_s3_bucket_versioning" "logs" {
  bucket = aws_s3_bucket.logs.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "logs" {
  bucket                  = aws_s3_bucket.logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket_arn" {
  value = aws_s3_bucket.logs.arn
}`,
        cfn: `AWSTemplateFormatVersion: "2010-09-09"
Parameters:
  Env:
    Type: String
    AllowedValues: [dev, prod]
    Default: dev
Resources:
  LogsBucket:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain          # keep the data if the stack is deleted
    Properties:
      BucketName: !Sub "acme-\${Env}-logs-\${AWS::Region}"
      VersioningConfiguration:
        Status: Enabled
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
Outputs:
  BucketArn:
    Value: !GetAtt LogsBucket.Arn`
      },
      azure: {
        tf: `resource "azurerm_resource_group" "rg" {
  name     = "rg-logs-prod"
  location = "westeurope"
}

resource "azurerm_storage_account" "logs" {
  name                            = "acmeprodlogs01"   # 3-24 lowercase letters/digits, globally unique
  resource_group_name             = azurerm_resource_group.rg.name
  location                        = azurerm_resource_group.rg.location
  account_tier                    = "Standard"
  account_replication_type        = "ZRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false

  blob_properties {
    versioning_enabled = true
  }
}

# The "bucket" is a container inside the account
resource "azurerm_storage_container" "logs" {
  name                  = "logs"
  storage_account_id    = azurerm_storage_account.logs.id
  container_access_type = "private"
}`,
        bicep: `param location string = resourceGroup().location

@minLength(3)
@maxLength(24)
param name string = 'acmeprodlogs01'

resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: name
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

resource blob 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: sa              // child resource: no dependsOn needed
  name: 'default'
  properties: { isVersioningEnabled: true }
}

resource logs 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blob
  name: 'logs'
  properties: { publicAccess: 'None' }
}

output id string = sa.id`,
        arm: `{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" },
    "name": { "type": "string", "defaultValue": "acmeprodlogs01", "minLength": 3, "maxLength": 24 }
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2023-05-01",
      "name": "[parameters('name')]",
      "location": "[parameters('location')]",
      "sku": { "name": "Standard_ZRS" },
      "kind": "StorageV2",
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "allowBlobPublicAccess": false,
        "supportsHttpsTrafficOnly": true
      }
    },
    {
      "type": "Microsoft.Storage/storageAccounts/blobServices",
      "apiVersion": "2023-05-01",
      "name": "[format('{0}/{1}', parameters('name'), 'default')]",
      "properties": { "isVersioningEnabled": true },
      "dependsOn": [
        "[resourceId('Microsoft.Storage/storageAccounts', parameters('name'))]"
      ]
    },
    {
      "type": "Microsoft.Storage/storageAccounts/blobServices/containers",
      "apiVersion": "2023-05-01",
      "name": "[format('{0}/{1}/{2}', parameters('name'), 'default', 'logs')]",
      "properties": { "publicAccess": "None" },
      "dependsOn": [
        "[resourceId('Microsoft.Storage/storageAccounts/blobServices', parameters('name'), 'default')]"
      ]
    }
  ],
  "outputs": {
    "id": {
      "type": "string",
      "value": "[resourceId('Microsoft.Storage/storageAccounts', parameters('name'))]"
    }
  }
}`
      },
      gcp: {
        tf: `resource "google_storage_bucket" "logs" {
  name                        = "acme-prod-logs-eu"   # globally unique
  location                    = "EU"                  # multi-region
  storage_class               = "STANDARD"
  uniform_bucket_level_access = true                  # IAM only, no object ACLs
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition {
      age = 90
    }
    action {
      type = "Delete"
    }
  }
}`,
        gcloud: `#!/usr/bin/env bash
set -euo pipefail
gcloud storage buckets create gs://acme-prod-logs-eu \\
  --location=EU --default-storage-class=STANDARD \\
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update gs://acme-prod-logs-eu --versioning
# lifecycle rules need a JSON file:
gcloud storage buckets update gs://acme-prod-logs-eu --lifecycle-file=lifecycle.json`
      }
    },

    network: {
      aws: {
        tf: `resource "aws_vpc" "main" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = "prod-vpc" }
}

# AWS subnets live in ONE availability zone
resource "aws_subnet" "app_a" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.20.1.0/24"
  availability_zone = "eu-west-1a"
}

resource "aws_security_group" "app" {
  name   = "app"
  vpc_id = aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "https" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "10.20.0.0/16"
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}`,
        cfn: `Resources:
  Vpc:
    Type: AWS::EC2::VPC
    Properties:
      CidrBlock: 10.20.0.0/16
      EnableDnsSupport: true
      EnableDnsHostnames: true
  AppSubnetA:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.20.1.0/24
      AvailabilityZone: !Select [0, !GetAZs ""]
  AppSg:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: app tier
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 443
          ToPort: 443
          CidrIp: 10.20.0.0/16
Outputs:
  VpcId:
    Value: !Ref Vpc
    Export:
      Name: prod-vpc-id        # other stacks: !ImportValue prod-vpc-id`
      },
      azure: {
        tf: `resource "azurerm_virtual_network" "main" {
  name                = "vnet-prod"
  address_space       = ["10.20.0.0/16"]
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
}

# Azure subnets span all zones of the region
resource "azurerm_subnet" "app" {
  name                 = "snet-app"
  resource_group_name  = azurerm_resource_group.rg.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = ["10.20.1.0/24"]
}

resource "azurerm_network_security_group" "app" {
  name                = "nsg-app"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name

  security_rule {
    name                       = "allow-https-from-vnet"
    priority                   = 100
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "443"
    source_address_prefix      = "VirtualNetwork"
    destination_address_prefix = "*"
  }
}

resource "azurerm_subnet_network_security_group_association" "app" {
  subnet_id                 = azurerm_subnet.app.id
  network_security_group_id = azurerm_network_security_group.app.id
}`,
        bicep: `param location string = resourceGroup().location

resource nsg 'Microsoft.Network/networkSecurityGroups@2024-05-01' = {
  name: 'nsg-app'
  location: location
  properties: {
    securityRules: [
      {
        name: 'allow-https-from-vnet'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourcePortRange: '*'
          destinationPortRange: '443'
          sourceAddressPrefix: 'VirtualNetwork'
          destinationAddressPrefix: '*'
        }
      }
    ]
  }
}

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-prod'
  location: location
  properties: {
    addressSpace: { addressPrefixes: [ '10.20.0.0/16' ] }
    subnets: [
      {
        name: 'snet-app'
        properties: {
          addressPrefix: '10.20.1.0/24'
          networkSecurityGroup: { id: nsg.id }   // implicit dependency
        }
      }
    ]
  }
}

output subnetId string = vnet.properties.subnets[0].id`,
        arm: `{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" }
  },
  "resources": [
    {
      "type": "Microsoft.Network/networkSecurityGroups",
      "apiVersion": "2024-05-01",
      "name": "nsg-app",
      "location": "[parameters('location')]",
      "properties": {
        "securityRules": [
          {
            "name": "allow-https-from-vnet",
            "properties": {
              "priority": 100,
              "direction": "Inbound",
              "access": "Allow",
              "protocol": "Tcp",
              "sourcePortRange": "*",
              "destinationPortRange": "443",
              "sourceAddressPrefix": "VirtualNetwork",
              "destinationAddressPrefix": "*"
            }
          }
        ]
      }
    },
    {
      "type": "Microsoft.Network/virtualNetworks",
      "apiVersion": "2024-05-01",
      "name": "vnet-prod",
      "location": "[parameters('location')]",
      "properties": {
        "addressSpace": { "addressPrefixes": [ "10.20.0.0/16" ] },
        "subnets": [
          {
            "name": "snet-app",
            "properties": {
              "addressPrefix": "10.20.1.0/24",
              "networkSecurityGroup": {
                "id": "[resourceId('Microsoft.Network/networkSecurityGroups', 'nsg-app')]"
              }
            }
          }
        ]
      },
      "dependsOn": [
        "[resourceId('Microsoft.Network/networkSecurityGroups', 'nsg-app')]"
      ]
    }
  ],
  "outputs": {
    "subnetId": {
      "type": "string",
      "value": "[resourceId('Microsoft.Network/virtualNetworks/subnets', 'vnet-prod', 'snet-app')]"
    }
  }
}`
      },
      gcp: {
        tf: `# A GCP VPC is GLOBAL; subnets are regional
resource "google_compute_network" "main" {
  name                    = "prod-vpc"
  auto_create_subnetworks = false   # custom mode
}

resource "google_compute_subnetwork" "app" {
  name                     = "app-euw1"
  network                  = google_compute_network.main.id
  region                   = "europe-west1"
  ip_cidr_range            = "10.20.1.0/24"
  private_ip_google_access = true
}

# Firewall rules belong to the network and target tags or service accounts
resource "google_compute_firewall" "https" {
  name          = "allow-https-internal"
  network       = google_compute_network.main.name
  direction     = "INGRESS"
  source_ranges = ["10.20.0.0/16"]
  target_tags   = ["app"]

  allow {
    protocol = "tcp"
    ports    = ["443"]
  }
}`,
        gcloud: `#!/usr/bin/env bash
set -euo pipefail
gcloud compute networks create prod-vpc --subnet-mode=custom
gcloud compute networks subnets create app-euw1 --network=prod-vpc \\
  --region=europe-west1 --range=10.20.1.0/24 \\
  --enable-private-ip-google-access
gcloud compute firewall-rules create allow-https-internal --network=prod-vpc \\
  --direction=INGRESS --allow=tcp:443 \\
  --source-ranges=10.20.0.0/16 --target-tags=app`
      }
    },

    vm: {
      aws: {
        tf: `data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

resource "aws_instance" "app" {
  ami                    = data.aws_ami.al2023.id
  instance_type          = "t3.medium"
  subnet_id              = aws_subnet.app_a.id
  vpc_security_group_ids = [aws_security_group.app.id]
  iam_instance_profile   = aws_iam_instance_profile.app.name   # role for the VM

  metadata_options {
    http_tokens = "required"          # IMDSv2 only
  }

  root_block_device {
    volume_size = 30
    volume_type = "gp3"
    encrypted   = true
  }

  tags = { Name = "app-1" }
}`,
        cfn: `Parameters:
  LatestAmi:
    Type: AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>
    Default: /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64
Resources:
  App:
    Type: AWS::EC2::Instance
    Properties:
      ImageId: !Ref LatestAmi
      InstanceType: t3.medium
      SubnetId: !Ref AppSubnetA
      SecurityGroupIds: [!Ref AppSg]
      IamInstanceProfile: !Ref AppInstanceProfile
      BlockDeviceMappings:
        - DeviceName: /dev/xvda
          Ebs:
            VolumeSize: 30
            VolumeType: gp3
            Encrypted: true
      Tags:
        - Key: Name
          Value: app-1
# IMDSv2-only: set it in a LaunchTemplate (MetadataOptions.HttpTokens: required)
# or as the account/region default for new instances.`
      },
      azure: {
        tf: `resource "azurerm_network_interface" "app" {
  name                = "nic-app-1"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.app.id
    private_ip_address_allocation = "Dynamic"
  }
}

resource "azurerm_linux_virtual_machine" "app" {
  name                  = "vm-app-1"
  resource_group_name   = azurerm_resource_group.rg.name
  location              = azurerm_resource_group.rg.location
  size                  = "Standard_D2s_v5"
  zone                  = "1"
  admin_username        = "azureuser"
  network_interface_ids = [azurerm_network_interface.app.id]

  admin_ssh_key {
    username   = "azureuser"
    public_key = file("~/.ssh/id_rsa.pub")
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Premium_LRS"
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "ubuntu-24_04-lts"
    sku       = "server"
    version   = "latest"
  }

  identity {
    type = "SystemAssigned"     # managed identity instead of keys
  }
}`,
        bicep: `param location string = resourceGroup().location
param subnetId string
param sshPublicKey string

resource nic 'Microsoft.Network/networkInterfaces@2024-05-01' = {
  name: 'nic-app-1'
  location: location
  properties: {
    ipConfigurations: [
      {
        name: 'internal'
        properties: {
          subnet: { id: subnetId }
          privateIPAllocationMethod: 'Dynamic'
        }
      }
    ]
  }
}

resource vm 'Microsoft.Compute/virtualMachines@2024-07-01' = {
  name: 'vm-app-1'
  location: location
  zones: [ '1' ]
  identity: { type: 'SystemAssigned' }
  properties: {
    hardwareProfile: { vmSize: 'Standard_D2s_v5' }
    osProfile: {
      computerName: 'vm-app-1'
      adminUsername: 'azureuser'
      linuxConfiguration: {
        disablePasswordAuthentication: true
        ssh: {
          publicKeys: [
            { path: '/home/azureuser/.ssh/authorized_keys', keyData: sshPublicKey }
          ]
        }
      }
    }
    storageProfile: {
      imageReference: { publisher: 'Canonical', offer: 'ubuntu-24_04-lts', sku: 'server', version: 'latest' }
      osDisk: { createOption: 'FromImage', managedDisk: { storageAccountType: 'Premium_LRS' } }
    }
    networkProfile: { networkInterfaces: [ { id: nic.id } ] }
  }
}`,
        arm: `{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" },
    "subnetId": { "type": "string" },
    "sshPublicKey": { "type": "string" }
  },
  "resources": [
    {
      "type": "Microsoft.Network/networkInterfaces",
      "apiVersion": "2024-05-01",
      "name": "nic-app-1",
      "location": "[parameters('location')]",
      "properties": {
        "ipConfigurations": [
          {
            "name": "internal",
            "properties": {
              "subnet": { "id": "[parameters('subnetId')]" },
              "privateIPAllocationMethod": "Dynamic"
            }
          }
        ]
      }
    },
    {
      "type": "Microsoft.Compute/virtualMachines",
      "apiVersion": "2024-07-01",
      "name": "vm-app-1",
      "location": "[parameters('location')]",
      "zones": [ "1" ],
      "identity": { "type": "SystemAssigned" },
      "properties": {
        "hardwareProfile": { "vmSize": "Standard_D2s_v5" },
        "osProfile": {
          "computerName": "vm-app-1",
          "adminUsername": "azureuser",
          "linuxConfiguration": {
            "disablePasswordAuthentication": true,
            "ssh": {
              "publicKeys": [
                {
                  "path": "/home/azureuser/.ssh/authorized_keys",
                  "keyData": "[parameters('sshPublicKey')]"
                }
              ]
            }
          }
        },
        "storageProfile": {
          "imageReference": {
            "publisher": "Canonical", "offer": "ubuntu-24_04-lts", "sku": "server", "version": "latest"
          },
          "osDisk": { "createOption": "FromImage", "managedDisk": { "storageAccountType": "Premium_LRS" } }
        },
        "networkProfile": {
          "networkInterfaces": [
            { "id": "[resourceId('Microsoft.Network/networkInterfaces', 'nic-app-1')]" }
          ]
        }
      },
      "dependsOn": [
        "[resourceId('Microsoft.Network/networkInterfaces', 'nic-app-1')]"
      ]
    }
  ]
}`
      },
      gcp: {
        tf: `resource "google_compute_instance" "app" {
  name         = "app-1"
  machine_type = "e2-standard-2"
  zone         = "europe-west1-b"
  tags         = ["app"]                 # matched by firewall target_tags

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = 30
      type  = "pd-balanced"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.app.id
    # no access_config block = no public IP
  }

  service_account {
    email  = google_service_account.app.email
    scopes = ["cloud-platform"]          # access is decided by IAM roles
  }

  shielded_instance_config {
    enable_secure_boot = true
  }

  metadata = {
    enable-oslogin = "TRUE"              # SSH via IAM, not static keys
  }
}`,
        gcloud: `#!/usr/bin/env bash
set -euo pipefail
gcloud compute instances create app-1 --zone=europe-west1-b \\
  --machine-type=e2-standard-2 --subnet=app-euw1 --no-address \\
  --image-family=debian-12 --image-project=debian-cloud \\
  --boot-disk-size=30GB --boot-disk-type=pd-balanced \\
  --service-account=app@PROJECT.iam.gserviceaccount.com --scopes=cloud-platform \\
  --tags=app --shielded-secure-boot --metadata=enable-oslogin=TRUE`
      }
    },

    k8s: {
      aws: {
        tf: `# Most teams use the community module: a raw EKS cluster needs
# IAM roles, an OIDC provider, add-ons and node groups (~15 resources).
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = "prod"
  cluster_version = "1.34"         # pick a version in standard support

  vpc_id     = aws_vpc.main.id
  subnet_ids = [aws_subnet.app_a.id, aws_subnet.app_b.id]

  cluster_endpoint_public_access           = false
  enable_cluster_creator_admin_permissions = true

  eks_managed_node_groups = {
    general = {
      instance_types = ["m6i.large"]
      min_size       = 2
      max_size       = 6
      desired_size   = 3
    }
  }
}`,
        cfn: `Resources:
  Cluster:
    Type: AWS::EKS::Cluster
    Properties:
      Name: prod
      Version: "1.34"
      RoleArn: !GetAtt ClusterRole.Arn       # IAM role defined elsewhere
      AccessConfig:
        AuthenticationMode: API              # EKS access entries, no aws-auth ConfigMap
      ResourcesVpcConfig:
        SubnetIds: [!Ref AppSubnetA, !Ref AppSubnetB]
        EndpointPublicAccess: false
        EndpointPrivateAccess: true
  NodeGroup:
    Type: AWS::EKS::Nodegroup
    Properties:
      ClusterName: !Ref Cluster
      NodeRole: !GetAtt NodeRole.Arn
      Subnets: [!Ref AppSubnetA, !Ref AppSubnetB]
      InstanceTypes: [m6i.large]
      ScalingConfig:
        MinSize: 2
        DesiredSize: 3
        MaxSize: 6`
      },
      azure: {
        tf: `resource "azurerm_kubernetes_cluster" "prod" {
  name                = "aks-prod"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  dns_prefix          = "aks-prod"
  kubernetes_version  = "1.34"       # pick a supported version

  default_node_pool {
    name                 = "system"
    vm_size              = "Standard_D4s_v5"
    vnet_subnet_id       = azurerm_subnet.aks.id
    zones                = ["1", "2", "3"]
    auto_scaling_enabled = true
    min_count            = 2
    max_count            = 6
  }

  identity {
    type = "SystemAssigned"
  }

  network_profile {
    network_plugin      = "azure"
    network_plugin_mode = "overlay"  # pods get IPs from an overlay, not the VNet
  }

  oidc_issuer_enabled       = true
  workload_identity_enabled = true
}`,
        bicep: `param location string = resourceGroup().location
param subnetId string

resource aks 'Microsoft.ContainerService/managedClusters@2024-09-01' = {
  name: 'aks-prod'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    dnsPrefix: 'aks-prod'
    kubernetesVersion: '1.34'
    agentPoolProfiles: [
      {
        name: 'system'
        mode: 'System'
        vmSize: 'Standard_D4s_v5'
        vnetSubnetID: subnetId
        availabilityZones: [ '1', '2', '3' ]
        enableAutoScaling: true
        count: 3
        minCount: 2
        maxCount: 6
      }
    ]
    networkProfile: { networkPlugin: 'azure', networkPluginMode: 'overlay' }
    oidcIssuerProfile: { enabled: true }
    securityProfile: { workloadIdentity: { enabled: true } }
  }
}`,
        arm: `{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" },
    "subnetId": { "type": "string" }
  },
  "resources": [
    {
      "type": "Microsoft.ContainerService/managedClusters",
      "apiVersion": "2024-09-01",
      "name": "aks-prod",
      "location": "[parameters('location')]",
      "identity": { "type": "SystemAssigned" },
      "properties": {
        "dnsPrefix": "aks-prod",
        "kubernetesVersion": "1.34",
        "agentPoolProfiles": [
          {
            "name": "system",
            "mode": "System",
            "vmSize": "Standard_D4s_v5",
            "vnetSubnetID": "[parameters('subnetId')]",
            "availabilityZones": [ "1", "2", "3" ],
            "enableAutoScaling": true,
            "count": 3,
            "minCount": 2,
            "maxCount": 6
          }
        ],
        "networkProfile": { "networkPlugin": "azure", "networkPluginMode": "overlay" },
        "oidcIssuerProfile": { "enabled": true },
        "securityProfile": { "workloadIdentity": { "enabled": true } }
      }
    }
  ]
}`
      },
      gcp: {
        tf: `resource "google_container_cluster" "prod" {
  name     = "prod"
  location = "europe-west1"          # a region = regional cluster (3 zones)

  network    = google_compute_network.main.id
  subnetwork = google_compute_subnetwork.app.id

  remove_default_node_pool = true    # manage node pools separately
  initial_node_count       = 1
  deletion_protection      = true

  release_channel {
    channel = "REGULAR"              # Google upgrades the version for you
  }

  workload_identity_config {
    workload_pool = "PROJECT.svc.id.goog"
  }

  ip_allocation_policy {}            # VPC-native (alias IPs)

  private_cluster_config {
    enable_private_nodes    = true
    enable_private_endpoint = false
    master_ipv4_cidr_block  = "172.16.0.0/28"
  }
}

resource "google_container_node_pool" "general" {
  name     = "general"
  cluster  = google_container_cluster.prod.id
  location = "europe-west1"

  autoscaling {
    min_node_count = 1               # PER ZONE in a regional cluster
    max_node_count = 3
  }

  node_config {
    machine_type = "e2-standard-4"
    workload_metadata_config {
      mode = "GKE_METADATA"
    }
  }
}`,
        gcloud: `#!/usr/bin/env bash
set -euo pipefail
gcloud container clusters create prod --region=europe-west1 \\
  --network=prod-vpc --subnetwork=app-euw1 --release-channel=regular \\
  --enable-ip-alias --enable-private-nodes --master-ipv4-cidr=172.16.0.0/28 \\
  --workload-pool=PROJECT.svc.id.goog \\
  --machine-type=e2-standard-4 --num-nodes=1 \\
  --enable-autoscaling --min-nodes=1 --max-nodes=3

# Or let Google manage the nodes entirely (Autopilot):
# gcloud container clusters create-auto prod --region=europe-west1`
      }
    }
  };
  // Infrastructure Manager runs the same Terraform code
  Object.keys(CODE).forEach(r => { CODE[r].gcp.im = CODE[r].gcp.tf; });

  // cross-cloud notes per resource
  const NOTES = {
    bucket: [
      B("AWS and GCP: the bucket is the top-level resource. Azure: you create a storage account first, and the 'bucket' is a container inside it. Account settings (replication, TLS, public access) apply to every container.", "ב-AWS וב-GCP ה-bucket הוא המשאב העליון. ב-Azure יוצרים קודם storage account, וה-'bucket' הוא container בתוכו. הגדרות ה-account (replication, TLS, גישה ציבורית) חלות על כל ה-containers."),
      B("Names are global on all three: S3 and GCS bucket names, and Azure storage account names (3-24 lowercase letters and digits, no hyphens).", "השמות גלובליים בשלושתם: שמות של bucket ב-S3 וב-GCS, ושמות של storage account ב-Azure (3 עד 24 אותיות קטנות וספרות, בלי מקפים)."),
      B("Redundancy is chosen differently: S3 is multi-AZ by default per region; Azure picks LRS / ZRS / GRS on the account; GCS picks a region, dual-region or multi-region location.", "בחירת השרידות שונה: S3 הוא multi-AZ כברירת מחדל בכל region; ב-Azure בוחרים LRS, ZRS או GRS על ה-account; ב-GCS בוחרים location של region, dual-region או multi-region.")
    ],
    network: [
      B("Scope differs: an AWS VPC and an Azure VNet are regional; a GCP VPC is global and only its subnets are regional.", "ההיקף שונה: VPC של AWS ו-VNet של Azure הם אזוריים; VPC של GCP הוא גלובלי, ורק ה-subnets שלו אזוריים."),
      B("Subnets and zones: an AWS subnet sits in one AZ (so you create one per AZ); Azure and GCP subnets span all zones of their region.", "Subnets ו-zones: subnet של AWS יושב ב-AZ אחד (לכן יוצרים אחד לכל AZ); ה-subnets של Azure ו-GCP פרוסים על כל ה-zones של ה-region."),
      B("Firewalls: AWS security groups attach to network interfaces and reference each other; Azure NSGs attach to a subnet or NIC and use priorities; GCP firewall rules live on the network and select targets by tag or service account.", "Firewalls: ה-security groups של AWS מוצמדים לממשקי רשת ויכולים להפנות זה לזה; NSG של Azure מוצמד ל-subnet או ל-NIC ועובד לפי priority; חוקי firewall של GCP יושבים על הרשת ובוחרים יעדים לפי tag או service account.")
    ],
    vm: [
      B("Identity instead of keys: AWS instance profile (IAM role), Azure managed identity, GCP service account. All three let code on the VM get short-lived tokens from a metadata endpoint.", "זהות במקום מפתחות: instance profile ב-AWS (IAM role), managed identity ב-Azure, service account ב-GCP. בשלושתם קוד על ה-VM מקבל tokens קצרי-חיים מ-metadata endpoint."),
      B("Azure makes the NIC a separate resource you must create; AWS and GCP create the interface inline with the VM.", "ב-Azure ה-NIC הוא משאב נפרד שחייבים ליצור; ב-AWS וב-GCP הממשק נוצר בתוך הגדרת ה-VM."),
      B("No public IP: AWS depends on the subnet setting and associate_public_ip_address; Azure has none unless you create a public IP; GCP has none when you leave out access_config.", "בלי IP ציבורי: ב-AWS זה תלוי בהגדרת ה-subnet וב-associate_public_ip_address; ב-Azure אין, אלא אם יוצרים public IP; ב-GCP אין כשמשמיטים את access_config.")
    ],
    k8s: [
      B("Effort differs a lot: raw EKS needs IAM roles, an OIDC provider and add-ons, so teams use a module (or EKS Auto Mode); AKS and GKE create a working cluster from one resource.", "המאמץ שונה מאוד: EKS גולמי צריך IAM roles, OIDC provider ו-add-ons, ולכן משתמשים ב-module (או ב-EKS Auto Mode); AKS ו-GKE יוצרים cluster עובד ממשאב אחד."),
      B("Pod-to-cloud identity: EKS Pod Identity or IRSA, AKS Workload Identity, GKE Workload Identity Federation. Turn it on at creation time.", "זהות מ-Pod לענן: EKS Pod Identity או IRSA, AKS Workload Identity, ו-Workload Identity Federation ב-GKE. מפעילים כבר ביצירה."),
      B("Upgrades: GKE release channels upgrade for you; AKS has auto-upgrade channels; EKS upgrades when you change the version (and extended support costs extra).", "שדרוגים: ב-GKE ה-release channels משדרגים בשבילך; ל-AKS יש ערוצי auto-upgrade; ב-EKS השדרוג קורה כשאתה משנה גרסה (ו-extended support עולה כסף).")
    ]
  };

  // ---------------------------------------------------------------- Rosetta: same idea, each syntax
  const ROSETTA = [
    { k: B("Reference another resource", "הפניה למשאב אחר"), tf: "aws_vpc.main.id", cfn: "!Ref Vpc\n!GetAtt LogsBucket.Arn", bicep: "vnet.id\nnsg.properties.securityRules", arm: "[resourceId('Microsoft.Network/virtualNetworks', 'vnet-prod')]\n[reference('vnet-prod').subnets]",
      note: B("Terraform, CloudFormation and Bicep infer the dependency from the reference. In ARM you also write dependsOn by hand (Bicep generates it for you).", "Terraform, CloudFormation ו-Bicep מסיקים את התלות מתוך ההפניה. ב-ARM כותבים גם dependsOn ידנית (Bicep מייצר אותו בשבילך).") },
    { k: B("Input parameter", "פרמטר קלט"), tf: 'variable "env" {\n  type    = string\n  default = "dev"\n}\n# use: var.env', cfn: "Parameters:\n  Env:\n    Type: String\n    Default: dev\n# use: !Ref Env", bicep: "@allowed([ 'dev', 'prod' ])\nparam env string = 'dev'\n// use: env", arm: '"parameters": {\n  "env": { "type": "string", "defaultValue": "dev",\n           "allowedValues": [ "dev", "prod" ] }\n}\n// use: [parameters(\'env\')]',
      note: B("Values per environment: terraform.tfvars, a CloudFormation parameters file or --parameter-overrides, a .bicepparam file, an ARM parameters JSON.", "ערכים לכל סביבה: terraform.tfvars, קובץ parameters או --parameter-overrides ב-CloudFormation, קובץ .bicepparam, או JSON של parameters ב-ARM.") },
    { k: B("Loop: N copies", "לולאה: N עותקים"), tf: 'resource "aws_subnet" "app" {\n  for_each   = { a = "10.20.1.0/24", b = "10.20.2.0/24" }\n  cidr_block = each.value\n  vpc_id     = aws_vpc.main.id\n}', cfn: "Transform: AWS::LanguageExtensions\nResources:\n  Fn::ForEach::Subnets:\n    - Az\n    - [a, b]\n    - Subnet\${Az}:\n        Type: AWS::EC2::Subnet\n        Properties: ...", bicep: "resource subnets 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' = [for s in subnetList: {\n  parent: vnet\n  name: s.name\n  properties: { addressPrefix: s.prefix }\n}]", arm: '"copy": {\n  "name": "subnetLoop",\n  "count": "[length(parameters(\'subnets\'))]"\n},\n"name": "[format(\'vnet-prod/{0}\', parameters(\'subnets\')[copyIndex()].name)]"',
      note: B("Prefer keyed loops (for_each with a map) over count/indexes: removing the first item from an indexed list shifts every index and recreates resources.", "עדיף לולאות עם מפתח (for_each עם map) על פני count ואינדקסים: הסרת הפריט הראשון מרשימה ממוספרת מזיזה את כל האינדקסים ויוצרת משאבים מחדש.") },
    { k: B("Condition: create only in prod", "תנאי: ליצור רק ב-prod"), tf: 'resource "aws_cloudwatch_metric_alarm" "cpu" {\n  count = var.env == "prod" ? 1 : 0\n  ...\n}', cfn: "Conditions:\n  IsProd: !Equals [!Ref Env, prod]\nResources:\n  CpuAlarm:\n    Type: AWS::CloudWatch::Alarm\n    Condition: IsProd", bicep: "resource alert 'Microsoft.Insights/metricAlerts@2018-03-01' = if (env == 'prod') {\n  ...\n}", arm: '{\n  "condition": "[equals(parameters(\'env\'), \'prod\')]",\n  "type": "Microsoft.Insights/metricAlerts",\n  ...\n}',
      note: B("Same idea everywhere; the trap is referencing a conditional resource that wasn't created (Terraform: one(aws_x.y[*].id); Bicep: the ?. operator or another condition).", "אותו רעיון בכולם; המלכודת היא להפנות למשאב מותנה שלא נוצר (ב-Terraform: one(aws_x.y[*].id); ב-Bicep: האופרטור ?. או תנאי נוסף).") },
    { k: B("Reuse: module", "שימוש חוזר: module"), tf: 'module "net" {\n  source  = "./modules/network"   # or a registry\n  cidr    = "10.20.0.0/16"\n}\n# use: module.net.subnet_id', cfn: "NetStack:\n  Type: AWS::CloudFormation::Stack   # nested stack\n  Properties:\n    TemplateURL: https://s3.amazonaws.com/bucket/net.yaml\n    Parameters: { Cidr: 10.20.0.0/16 }", bicep: "module net './network.bicep' = {\n  name: 'net'\n  params: { cidr: '10.20.0.0/16' }\n}\n// or: 'br/public:avm/res/network/virtual-network:<version>'\n// use: net.outputs.subnetId", arm: '{\n  "type": "Microsoft.Resources/deployments",\n  "apiVersion": "2022-09-01",\n  "name": "net",\n  "properties": {\n    "mode": "Incremental",\n    "templateLink": { "uri": "https://.../network.json" }\n  }\n}',
      note: B("Bicep modules become nested deployments in the compiled ARM. Azure Verified Modules (AVM) publish official Bicep and Terraform modules.", "מודולים של Bicep הופכים ל-nested deployments ב-ARM המקומפל. Azure Verified Modules (AVM) מפרסמים מודולים רשמיים ל-Bicep ול-Terraform.") },
    { k: B("Read something that already exists", "לקרוא משאב שכבר קיים"), tf: 'data "aws_vpc" "shared" {\n  tags = { Name = "shared-vpc" }\n}', cfn: "# cross-stack: export in one stack, import in another\nVpcId: !ImportValue shared-vpc-id\n# or an SSM parameter:\n#   Type: AWS::SSM::Parameter::Value<String>", bicep: "resource shared 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {\n  name: 'shared-vnet'\n  scope: resourceGroup('rg-network')\n}", arm: "[reference(resourceId('rg-network', 'Microsoft.Network/virtualNetworks', 'shared-vnet'), '2024-05-01')]",
      note: B("This only reads; it never manages. To bring an existing resource under management use import: Terraform import blocks, CloudFormation resource import, or for Azure, export the resource and redeploy it.", "זה רק קורא, לא מנהל. כדי להכניס משאב קיים לניהול משתמשים ב-import: בלוקי import ב-Terraform, resource import ב-CloudFormation, וב-Azure מייצאים את המשאב ופורסים אותו מחדש.") },
    { k: B("Output a value", "להוציא ערך החוצה"), tf: 'output "vpc_id" {\n  value = aws_vpc.main.id\n}', cfn: "Outputs:\n  VpcId:\n    Value: !Ref Vpc\n    Export: { Name: prod-vpc-id }", bicep: "output vnetId string = vnet.id", arm: '"outputs": {\n  "vnetId": { "type": "string",\n    "value": "[resourceId(\'Microsoft.Network/virtualNetworks\', \'vnet-prod\')]" }\n}',
      note: B("Never output secrets in plain text: Terraform keeps outputs in state (mark sensitive = true), and ARM deployment outputs are visible in the deployment history.", "אל תוציא סודות כטקסט גלוי: Terraform שומר outputs ב-state (סמן sensitive = true), ו-outputs של ARM גלויים בהיסטוריית ה-deployments.") }
  ];
  const RCOLS = [["tf", "Terraform"], ["cfn", "CloudFormation"], ["bicep", "Bicep"], ["arm", "ARM JSON"]];

  // ---------------------------------------------------------------- lifecycle: what happens when...
  const LIFE = [
    { k: B("I delete a resource from the code and deploy", "מחקתי משאב מהקוד ועשיתי deploy"),
      a: {
        tf: B("The plan shows '1 to destroy' and apply deletes it. Protect data with lifecycle { prevent_destroy = true }, or use a removed block to stop managing it without deleting.", "ה-plan מראה '1 to destroy' וה-apply מוחק אותו. מגינים על דאטה עם lifecycle { prevent_destroy = true }, או משתמשים בבלוק removed כדי להפסיק לנהל בלי למחוק."),
        cfn: B("The stack update deletes it, unless the resource has DeletionPolicy: Retain (then it is only removed from the stack).", "עדכון ה-stack מוחק אותו, אלא אם למשאב יש DeletionPolicy: Retain (ואז הוא רק יוצא מה-stack)."),
        bicep: B("Default Incremental mode: nothing happens. The resource stays, now unmanaged. Complete mode deletes it; a deployment stack with actionOnUnmanage decides delete or detach.", "במצב Incremental (ברירת המחדל) לא קורה כלום: המשאב נשאר, ועכשיו אף אחד לא מנהל אותו. מצב Complete מוחק אותו; deployment stack עם actionOnUnmanage מחליט אם למחוק או לנתק."),
        arm: B("Same as Bicep: Incremental leaves it, Complete deletes everything in the resource group that isn't in the template. Complete on a shared resource group is how outages happen.", "כמו Bicep: Incremental משאיר אותו, ו-Complete מוחק כל מה שב-resource group ולא נמצא ב-template. Complete על resource group משותף זה בדיוק איך קורות תקלות."),
        gcloud: B("Nothing. There is no desired state to compare against, so the resource lives on until someone deletes it by hand.", "כלום. אין מצב רצוי להשוות אליו, אז המשאב ממשיך לחיות עד שמישהו מוחק אותו ידנית."),
        im: B("Same as Terraform: the managed run plans a destroy and deletes it.", "כמו Terraform: ההרצה המנוהלת מתכננת destroy ומוחקת אותו.")
      } },
    { k: B("Someone changed a setting in the console (drift)", "מישהו שינה הגדרה ב-console (drift)"),
      a: {
        tf: B("The next plan refreshes from the cloud, shows the difference, and apply puts your value back. terraform plan -refresh-only shows drift without changing anything.", "ה-plan הבא מרענן מהענן, מראה את ההבדל, וה-apply מחזיר את הערך שלך. הפקודה terraform plan -refresh-only מראה drift בלי לשנות כלום."),
        cfn: B("Drift detection (detect-stack-drift) reports it, but an update only touches properties that changed in the template, so drift on untouched properties usually stays.", "Drift detection (detect-stack-drift) מדווח עליו, אבל עדכון נוגע רק במאפיינים שהשתנו ב-template, אז drift במאפיינים שלא נגעת בהם בדרך כלל נשאר."),
        bicep: B("Redeploying sends the full declared resource body again, so declared properties go back to your values. what-if shows the difference first. Properties you didn't declare keep the manual change.", "deploy חוזר שולח שוב את כל גוף המשאב המוצהר, אז מאפיינים מוצהרים חוזרים לערכים שלך. what-if מראה את ההבדל קודם. מאפיינים שלא הצהרת עליהם שומרים על השינוי הידני."),
        arm: B("Same as Bicep: what-if shows it and a redeploy reverts the declared properties.", "כמו Bicep: what-if מראה אותו ו-deploy חוזר מחזיר את המאפיינים המוצהרים."),
        gcloud: B("No one finds out. This is the main reason teams move from scripts to declarative IaC.", "אף אחד לא יודע. זו הסיבה העיקרית שצוותים עוברים מסקריפטים ל-IaC דקלרטיבי."),
        im: B("Same as Terraform on the next preview or apply.", "כמו Terraform ב-preview או ב-apply הבא.")
      } },
    { k: B("The deployment fails halfway", "ה-deploy נכשל באמצע"),
      a: {
        tf: B("No automatic rollback. What was created is recorded in state; fix the code and apply again (it continues from where it stopped).", "אין rollback אוטומטי. מה שנוצר נרשם ב-state; מתקנים את הקוד ומריצים apply שוב (הוא ממשיך מאיפה שעצר)."),
        cfn: B("Automatic rollback to the last good state (unless you passed --disable-rollback). A rollback that also fails leaves UPDATE_ROLLBACK_FAILED, fixed with continue-update-rollback.", "Rollback אוטומטי למצב התקין האחרון (אלא אם העברת --disable-rollback). אם גם ה-rollback נכשל, נשארים ב-UPDATE_ROLLBACK_FAILED ומתקנים עם continue-update-rollback."),
        bicep: B("No automatic rollback: resources that succeeded stay. Optional --rollback-on-error redeploys the last successful deployment.", "אין rollback אוטומטי: משאבים שהצליחו נשארים. האפשרות --rollback-on-error פורסת מחדש את ה-deployment המוצלח האחרון."),
        arm: B("Same as Bicep. Because deployments are idempotent PUTs, simply fixing and redeploying is the normal recovery.", "כמו Bicep. כיוון ש-deployments הם PUT אידמפוטנטי, הדרך הרגילה להתאושש היא לתקן ולפרוס שוב."),
        gcloud: B("set -e stops the script; you now have half the resources and must clean up or skip what exists by hand.", "set -e עוצר את הסקריפט; עכשיו יש לך חצי מהמשאבים, וצריך לנקות או לדלג על מה שקיים ידנית."),
        im: B("Same as Terraform; the run's logs and state stay in the deployment revision.", "כמו Terraform; הלוגים וה-state של ההרצה נשמרים ב-revision של ה-deployment.")
      } },
    { k: B("Where does the 'state' live?", "איפה נמצא ה-'state'?"), a: Object.fromEntries(Object.entries(TOOLS).map(([id, x]) => [id, x.state])) },
    { k: B("I want to see changes before applying", "אני רוצה לראות שינויים לפני שמחילים"),
      a: {
        tf: B("terraform plan -out=tfplan, then apply exactly that file. Post the plan on the PR.", "terraform plan -out=tfplan, ואז apply בדיוק לקובץ הזה. מפרסמים את ה-plan ב-PR."),
        cfn: B("Create a change set, review it, then execute-change-set. 'Replacement: True' in the change set means delete-and-recreate: read it twice.", "יוצרים change set, בודקים, ואז execute-change-set. 'Replacement: True' ב-change set פירושו מחיקה ויצירה מחדש: לקרוא פעמיים."),
        bicep: B("az deployment group what-if. It can show noise for properties the API fills in; learn to read it.", "az deployment group what-if. הוא יכול להראות רעש על מאפיינים שה-API ממלא בעצמו; צריך ללמוד לקרוא אותו."),
        arm: B("Same what-if command, with --template-file.", "אותה פקודת what-if, עם --template-file."),
        gcloud: B("Impossible: there is no plan step. You review the script, not the change.", "בלתי אפשרי: אין שלב plan. בודקים את הסקריפט, לא את השינוי."),
        im: B("gcloud infra-manager previews create, then export the plan.", "gcloud infra-manager previews create, ואחר כך מייצאים את ה-plan.")
      } },
    { k: B("Bring existing resources under IaC", "להכניס משאבים קיימים ל-IaC"),
      a: {
        tf: B("import blocks (Terraform 1.5+) plus terraform plan -generate-config-out=generated.tf to draft the code. aztfexport exists for Azure.", "בלוקי import (מ-Terraform 1.5) ועוד terraform plan -generate-config-out=generated.tf כדי לקבל טיוטת קוד. ל-Azure יש aztfexport."),
        cfn: B("Resource import through a change set of type IMPORT, or the IaC generator, which scans the account and writes a template.", "Resource import דרך change set מסוג IMPORT, או IaC generator שסורק את החשבון וכותב template."),
        bicep: B("Export the resource group template and decompile it (az bicep decompile), or paste a resource ID into the Bicep VS Code extension. Expect cleanup work.", "מייצאים את ה-template של ה-resource group ועושים לו decompile (az bicep decompile), או מדביקים resource ID בהרחבת Bicep של VS Code. צפויה עבודת ניקוי."),
        arm: B("Portal 'Export template' or az group export. The output is verbose and often needs edits before it redeploys cleanly.", "'Export template' בפורטל או az group export. הפלט מפורט מאוד ולעיתים קרובות צריך עריכה לפני שהוא נפרס נקי."),
        gcloud: B("gcloud resource-config bulk-export --resource-format=terraform writes Terraform for existing resources.", "הפקודה gcloud resource-config bulk-export --resource-format=terraform כותבת Terraform עבור משאבים קיימים."),
        im: B("Import into the Terraform code first, then let Infrastructure Manager run it.", "קודם עושים import לקוד ה-Terraform, ואז נותנים ל-Infrastructure Manager להריץ אותו.")
      } }
  ];

  // ---------------------------------------------------------------- cross-cloud service map (+ Terraform resource types)
  const MAP = [
    ["org", B("Account / billing boundary", "גבול חשבון וחיוב"), "AWS account · aws_organizations_account", "Subscription · azurerm_subscription", "Project · google_project", B("GCP projects are cheap and are the main isolation unit; AWS accounts play the same role.", "פרויקטים ב-GCP זולים והם יחידת הבידוד העיקרית; חשבונות AWS ממלאים את אותו תפקיד.")],
    ["org", B("Hierarchy & guardrails", "היררכיה ו-guardrails"), "OU + SCP · aws_organizations_policy", "Management group + Azure Policy · azurerm_management_group, azurerm_policy_definition", "Folder + Org Policy · google_folder, google_org_policy_policy", B("Guardrails at the top beat reviews at the bottom.", "Guardrails למעלה עדיפים על code review למטה.")],
    ["org", B("Grouping resources", "קיבוץ משאבים"), "Tags (and CloudFormation stacks)", "Resource group · azurerm_resource_group", "Project + labels", B("Azure resource groups are mandatory and are a lifecycle unit: deleting one deletes everything in it.", "ב-Azure resource group הוא חובה, והוא יחידת מחזור חיים: מחיקה שלו מוחקת את כל מה שבתוכו.")],
    ["net", B("Virtual network", "רשת וירטואלית"), "VPC (regional) · aws_vpc", "VNet (regional) · azurerm_virtual_network", "VPC (global) · google_compute_network", NOTES.network[0]],
    ["net", B("Subnet", "Subnet"), "Subnet (one AZ) · aws_subnet", "Subnet (all zones) · azurerm_subnet", "Subnetwork (regional) · google_compute_subnetwork", NOTES.network[1]],
    ["net", B("Firewall rules", "חוקי firewall"), "Security group · aws_security_group (+ NACL)", "NSG · azurerm_network_security_group", "VPC firewall rule · google_compute_firewall", NOTES.network[2]],
    ["net", B("Outbound NAT", "NAT יוצא"), "NAT gateway · aws_nat_gateway", "NAT gateway · azurerm_nat_gateway", "Cloud NAT · google_compute_router_nat", B("NAT data processing is a classic surprise on the bill; send traffic to cloud APIs through private endpoints.", "עיבוד דאטה ב-NAT הוא הפתעה קלאסית בחשבון; שולחים traffic ל-API-ים של הענן דרך private endpoints.")],
    ["net", B("Network peering", "Peering בין רשתות"), "VPC peering · aws_vpc_peering_connection (or Transit Gateway)", "VNet peering · azurerm_virtual_network_peering (or Virtual WAN)", "VPC peering · google_compute_network_peering (or NCC)", B("Peering is not transitive on any of the three; hubs exist for that.", "Peering לא טרנזיטיבי באף אחד מהשלושה; בשביל זה יש hubs.")],
    ["net", B("Private endpoint to a managed service", "Private endpoint לשירות מנוהל"), "PrivateLink / VPC endpoint · aws_vpc_endpoint", "Private Endpoint · azurerm_private_endpoint", "Private Service Connect · google_compute_forwarding_rule", B("Remember the DNS part: the service name must resolve to the private IP.", "לא לשכוח את החלק של DNS: שם השירות חייב להחזיר את ה-IP הפרטי.")],
    ["net", B("L7 load balancer", "Load balancer בשכבה 7"), "ALB · aws_lb (load_balancer_type = application)", "Application Gateway · azurerm_application_gateway", "External/Internal Application LB · google_compute_url_map + proxy + forwarding rule", B("GCP builds an LB from several resources (forwarding rule, proxy, URL map, backend service).", "ב-GCP בונים LB מכמה משאבים (forwarding rule, proxy, URL map, backend service).")],
    ["net", B("L4 load balancer", "Load balancer בשכבה 4"), "NLB · aws_lb (load_balancer_type = network)", "Azure Load Balancer · azurerm_lb", "Network LB · google_compute_forwarding_rule + backend service", B("L4 keeps client IPs and handles non-HTTP protocols.", "L4 שומר את ה-IP של הלקוח ומטפל בפרוטוקולים שאינם HTTP.")],
    ["net", B("DNS", "DNS"), "Route 53 · aws_route53_zone", "Azure DNS · azurerm_dns_zone", "Cloud DNS · google_dns_managed_zone", B("All three offer private zones attached to your networks.", "שלושתם מציעים zones פרטיים שמחוברים לרשתות שלך.")],
    ["net", B("CDN + WAF", "CDN ו-WAF"), "CloudFront + AWS WAF · aws_cloudfront_distribution, aws_wafv2_web_acl", "Front Door + WAF policy · azurerm_cdn_frontdoor_profile, azurerm_cdn_frontdoor_firewall_policy", "Cloud CDN + Cloud Armor · google_compute_backend_bucket, google_compute_security_policy", B("WAF rules are code too; keep them in the same repo and review them.", "גם חוקי WAF הם קוד; שומרים אותם באותו repo ועושים להם review.")],
    ["compute", B("Virtual machine", "מכונה וירטואלית"), "EC2 · aws_instance", "Virtual Machine · azurerm_linux_virtual_machine", "Compute Engine · google_compute_instance", NOTES.vm[1]],
    ["compute", B("VM autoscaling group", "קבוצת VMs עם autoscaling"), "Auto Scaling group · aws_autoscaling_group", "VM Scale Set · azurerm_linux_virtual_machine_scale_set", "Managed instance group · google_compute_region_instance_group_manager", B("All three need an image/template plus a scaling policy.", "שלושתם צריכים image או template ועוד scaling policy.")],
    ["compute", B("Managed Kubernetes", "Kubernetes מנוהל"), "EKS · aws_eks_cluster", "AKS · azurerm_kubernetes_cluster", "GKE · google_container_cluster", NOTES.k8s[0]],
    ["compute", B("Functions (FaaS)", "Functions (FaaS)"), "Lambda · aws_lambda_function", "Azure Functions · azurerm_linux_function_app", "Cloud Run functions · google_cloudfunctions2_function", B("Cold starts and per-invocation limits differ; check timeouts (Lambda max 15 min).", "Cold starts והמגבלות לכל הפעלה שונים; בדוק timeouts (ב-Lambda המקסימום הוא 15 דקות).")],
    ["compute", B("Serverless containers", "קונטיינרים serverless"), "ECS on Fargate · aws_ecs_service (or App Runner)", "Container Apps · azurerm_container_app", "Cloud Run · google_cloud_run_v2_service", B("Cloud Run and Container Apps scale to zero; Fargate services keep at least the desired count.", "Cloud Run ו-Container Apps יורדים לאפס; שירותי Fargate שומרים לפחות את ה-desired count.")],
    ["compute", B("Container registry", "Container registry"), "ECR · aws_ecr_repository", "ACR · azurerm_container_registry", "Artifact Registry · google_artifact_registry_repository", B("Use the registry in the same region as the cluster to avoid egress cost and slow pulls.", "משתמשים ב-registry באותו region של ה-cluster כדי להימנע מעלות egress ומ-pull איטי.")],
    ["data", B("Object storage", "אחסון אובייקטים"), "S3 · aws_s3_bucket", "Blob Storage · azurerm_storage_account + azurerm_storage_container", "Cloud Storage · google_storage_bucket", NOTES.bucket[0]],
    ["data", B("Block disk", "דיסק בלוקים"), "EBS · aws_ebs_volume", "Managed Disk · azurerm_managed_disk", "Persistent Disk / Hyperdisk · google_compute_disk", B("A disk lives in one zone on all three (except regional/replicated disk types).", "בשלושתם דיסק חי ב-zone אחד (חוץ מסוגי דיסק אזוריים או משוכפלים).")],
    ["data", B("Shared file system", "מערכת קבצים משותפת"), "EFS · aws_efs_file_system", "Azure Files · azurerm_storage_share", "Filestore · google_filestore_instance", B("NFS semantics and throughput limits differ a lot; test with your workload.", "הסמנטיקה של NFS ומגבלות ה-throughput שונות מאוד; תבדוק עם ה-workload שלך.")],
    ["data", B("Managed PostgreSQL", "PostgreSQL מנוהל"), "RDS / Aurora · aws_db_instance, aws_rds_cluster", "Azure Database for PostgreSQL flexible server · azurerm_postgresql_flexible_server", "Cloud SQL / AlloyDB · google_sql_database_instance", B("Set deletion protection in IaC: a renamed resource can mean a dropped database.", "מגדירים deletion protection ב-IaC: שינוי שם של משאב יכול להיות מחיקה של מסד נתונים.")],
    ["data", B("NoSQL key-value / document", "NoSQL מסוג key-value או document"), "DynamoDB · aws_dynamodb_table", "Cosmos DB · azurerm_cosmosdb_account", "Firestore / Bigtable · google_firestore_database", B("Capacity models differ (on-demand vs RU/s vs nodes); model the cost before choosing.", "מודלי הקיבולת שונים (on-demand מול RU/s מול nodes); מחשבים עלות לפני שבוחרים.")],
    ["data", B("Managed Redis", "Redis מנוהל"), "ElastiCache · aws_elasticache_replication_group", "Azure Managed Redis / Azure Cache for Redis · azurerm_managed_redis, azurerm_redis_cache", "Memorystore · google_redis_instance", B("Check the engine: some offerings now run Valkey, the open-source Redis fork.", "תבדוק את המנוע: חלק מההצעות מריצות היום Valkey, ה-fork הפתוח של Redis.")],
    ["msg", B("Queue", "תור"), "SQS · aws_sqs_queue", "Service Bus queue · azurerm_servicebus_queue (or Storage Queue)", "Pub/Sub subscription · google_pubsub_subscription (or Cloud Tasks)", B("GCP has no plain queue product; Pub/Sub pull subscriptions play that role.", "ל-GCP אין מוצר תור פשוט; pull subscriptions של Pub/Sub ממלאים את התפקיד הזה.")],
    ["msg", B("Pub/sub topic", "Topic של pub/sub"), "SNS · aws_sns_topic", "Service Bus topic · azurerm_servicebus_topic", "Pub/Sub · google_pubsub_topic", B("Fan-out to many subscribers; each subscriber gets its own copy.", "Fan-out להרבה מנויים; כל מנוי מקבל עותק משלו.")],
    ["msg", B("Event streaming (Kafka-like)", "Event streaming (בסגנון Kafka)"), "Kinesis / MSK · aws_kinesis_stream, aws_msk_cluster", "Event Hubs · azurerm_eventhub", "Managed Service for Apache Kafka / Pub/Sub · google_managed_kafka_cluster", B("Event Hubs speaks the Kafka protocol; MSK and Google's service run real Kafka.", "Event Hubs מדבר בפרוטוקול של Kafka; MSK והשירות של Google מריצים Kafka אמיתי.")],
    ["msg", B("Event routing bus", "Event bus לניתוב אירועים"), "EventBridge · aws_cloudwatch_event_bus, aws_cloudwatch_event_rule", "Event Grid · azurerm_eventgrid_topic", "Eventarc · google_eventarc_trigger", B("Use it for 'something happened' events from cloud services into your code.", "משתמשים בו לאירועי 'משהו קרה' משירותי הענן אל הקוד שלך.")],
    ["sec", B("Workload identity / role", "זהות workload ו-role"), "IAM role · aws_iam_role", "Managed identity + role assignment · azurerm_user_assigned_identity, azurerm_role_assignment", "Service account + IAM binding · google_service_account, google_project_iam_member", B("AWS attaches permissions to the role (policies); Azure and GCP grant roles to the identity at a scope.", "ב-AWS מצמידים הרשאות ל-role (policies); ב-Azure וב-GCP נותנים roles לזהות ברמת scope מסוים.")],
    ["sec", B("Secrets", "סודות"), "Secrets Manager · aws_secretsmanager_secret", "Key Vault secret · azurerm_key_vault_secret", "Secret Manager · google_secret_manager_secret", B("Putting the secret VALUE in IaC writes it into state; create the container in IaC and the value out of band.", "שמירת ערך הסוד ב-IaC כותבת אותו ל-state; יוצרים את המיכל ב-IaC ואת הערך מחוץ לו.")],
    ["sec", B("Encryption keys", "מפתחות הצפנה"), "KMS · aws_kms_key", "Key Vault key / Managed HSM · azurerm_key_vault_key", "Cloud KMS · google_kms_crypto_key", B("Keys usually can't be deleted immediately (scheduled deletion windows): good for safety, bad for name reuse.", "בדרך כלל אי אפשר למחוק מפתחות מיד (חלון מחיקה מתוזמן): טוב לבטיחות, רע לשימוש חוזר בשם.")],
    ["obs", B("Logs", "לוגים"), "CloudWatch Logs · aws_cloudwatch_log_group", "Log Analytics workspace · azurerm_log_analytics_workspace", "Cloud Logging · google_logging_project_sink", B("Set retention in IaC; default retention is a cost and compliance decision.", "מגדירים retention ב-IaC; ה-retention של ברירת המחדל היא החלטה של עלות ו-compliance.")],
    ["obs", B("Metric alert", "התראה על metric"), "CloudWatch alarm · aws_cloudwatch_metric_alarm", "Azure Monitor alert · azurerm_monitor_metric_alert", "Cloud Monitoring alert · google_monitoring_alert_policy", B("Alerts in code get reviewed and copied to every environment.", "התראות בקוד עוברות review ומועתקות לכל סביבה.")],
    ["iac", B("Native IaC", "IaC מקורי של הענן"), "CloudFormation (+ CDK)", "ARM templates + Bicep", "Infrastructure Manager (managed Terraform)", B("Terraform/OpenTofu covers all three with one workflow; native tools get new features on day one.", "Terraform או OpenTofu מכסים את שלושתם עם workflow אחד; הכלים המקוריים מקבלים פיצ'רים חדשים כבר ביום הראשון.")]
  ];
  const CATS = { all: B("All", "הכול"), org: B("Accounts & governance", "חשבונות וממשל"), net: B("Network", "רשת"), compute: B("Compute", "Compute"), data: B("Storage & data", "אחסון ודאטה"), msg: B("Messaging", "הודעות"), sec: B("Identity & security", "זהות ואבטחה"), obs: B("Observability", "ניטור"), iac: "IaC" };

  // ---------------------------------------------------------------- UI
  // Dim comments: the first # or // that is outside quotes and starts the line or follows whitespace.
  const commentAt = (line) => {
    let q = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      const startOk = i === 0 || /\s/.test(line[i - 1]);
      if (startOk && (c === "#" || (c === "/" && line[i + 1] === "/"))) return i;
    }
    return -1;
  };
  const highlight = (code) => String(code).split("\n").map(line => {
    const i = commentAt(line);
    return i < 0 ? esc(line) : `${esc(line.slice(0, i))}<span style="opacity:.6">${esc(line.slice(i))}</span>`;
  }).join("\n");

  I.sims.iac = {
    icon: "🧬", track: "cloud",
    title: { en: "IaC explorer: Terraform vs Bicep vs ARM vs CloudFormation, across clouds", he: "IaC explorer: Terraform מול Bicep מול ARM מול CloudFormation, בכל העננים" },
    desc: { en: "Pick a resource and a cloud and read the same thing in two tools side by side. Then compare syntax (references, loops, conditions, modules), what each tool does when you delete code, hit drift or fail halfway, and a service map with the Terraform resource type for every cloud.", he: "בחר משאב וענן, וקרא את אותו הדבר בשני כלים זה לצד זה. אחר כך השווה תחביר (הפניות, לולאות, תנאים, modules), מה כל כלי עושה כשמוחקים קוד, כשיש drift או כשה-deploy נכשל באמצע, ומפת שירותים עם סוג המשאב ב-Terraform לכל ענן." },
    mount(el, H) {
      const t = T(H), L = (o) => (typeof o === "string" ? o : o[H.lang] || o.en);
      const st = { tab: "code", res: "bucket", cloud: "azure", left: "bicep", right: "arm", rq: "", cat: "all", life: 0 };
      const toolsFor = (c) => Object.keys(TOOLS).filter(id => TOOLS[id].clouds.includes(c));
      const tabs = [["code", "🧾", t("Same resource, two tools", "אותו משאב, שני כלים")], ["rosetta", "🔤", t("Syntax Rosetta", "מילון תחביר")], ["life", "🔄", t("What happens when…", "מה קורה כש…")], ["map", "🗺️", t("Cloud service map", "מפת שירותים בין עננים")]];
      el.innerHTML = `<div class="row" id="iacTabs" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${tabs.map(([k, ic, lb]) => `<button class="btn small" data-tab="${k}">${ic} ${lb}</button>`).join("")}</div><div id="iacBody"></div>`;
      const $ = (s) => el.querySelector(s), body = $("#iacBody");

      const toolCol = (side) => {
        const id = st[side], tl = TOOLS[id], code = CODE[st.res][st.cloud][id] || "";
        const lines = code.split("\n").length;
        return `<div style="min-width:0">
          <div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><select data-side="${side}">${toolsFor(st.cloud).map(x => `<option value="${x}" ${x === id ? "selected" : ""}>${esc(TOOLS[x].name)}</option>`).join("")}</select>
            <span class="tag">${tl.lang}</span><span class="tag">${lines} ${t("lines", "שורות")}</span></div>
          <div class="muted small" style="margin-bottom:4px">${esc(L(tl.style))}</div>
          <pre style="max-height:430px;overflow:auto;font-size:.82em;margin:0">${highlight(code)}</pre>
          <div style="margin-top:8px;font-size:.88em">
            <div><b>${t("Preview", "תצוגה מקדימה")}</b></div><pre style="font-size:.8em;margin:2px 0 6px;white-space:pre-wrap">${esc(tl.preview)}</pre>
            <div><b>${t("Deploy", "פריסה")}</b></div><pre style="font-size:.8em;margin:2px 0 6px;white-space:pre-wrap">${esc(tl.apply)}</pre>
            <div><b>${t("Remove", "הסרה")}</b></div><pre style="font-size:.8em;margin:2px 0 6px;white-space:pre-wrap">${esc(tl.destroy)}</pre>
            <div><b>State:</b> ${esc(L(tl.state))}</div>
          </div></div>`;
      };
      const pickPair = () => {
        const ts = toolsFor(st.cloud);
        if (!ts.includes(st.left)) st.left = ts[0];
        if (!ts.includes(st.right) || st.right === st.left) st.right = ts.find(x => x !== st.left) || ts[0];
      };
      const insight = () => {
        const a = CODE[st.res][st.cloud][st.left] || "", b = CODE[st.res][st.cloud][st.right] || "";
        const la = a.split("\n").length, lb = b.split("\n").length, pair = [st.left, st.right].sort().join("+");
        if (pair === "arm+bicep") return t(`💡 Same deployment, ${la > lb ? la : lb} vs ${la > lb ? lb : la} lines. Bicep is a thinner language over ARM: <code>az bicep build</code> turns the left into the right, adding <code>dependsOn</code>, <code>resourceId()</code> and <code>format()</code> for you. Azure only ever receives ARM JSON.`,
          `💡 אותו deployment, ${la > lb ? la : lb} מול ${la > lb ? lb : la} שורות. Bicep היא שפה דקה מעל ARM: הפקודה <code>az bicep build</code> הופכת אחד לשני ומוסיפה בשבילך את <code>dependsOn</code>, <code>resourceId()</code> ו-<code>format()</code>. ל-Azure מגיע תמיד רק ARM JSON.`);
        if (pair === "im+tf") return t("💡 Identical code. The difference is who runs it: you (CI runner + your state bucket) or Google (managed runs, stored state, revisions). Infrastructure Manager is Google's answer to 'native IaC', after Deployment Manager was deprecated.", "💡 קוד זהה. ההבדל הוא מי מריץ אותו: אתה (CI runner ו-bucket של state משלך) או Google (הרצות מנוהלות, state שמור, revisions). Infrastructure Manager היא התשובה של Google ל-'IaC מקורי', אחרי ש-Deployment Manager הוצא משימוש.");
        if (pair.includes("gcloud")) return t("💡 Declarative vs imperative: the .tf file says what should exist and Terraform works out the steps; the script says which steps to run. Run the script twice and it fails; run terraform apply twice and the second run says 'No changes'.", "💡 דקלרטיבי מול אימפרטיבי: קובץ ה-Terraform אומר מה צריך להתקיים, ו-Terraform מחשב את הצעדים; הסקריפט אומר אילו צעדים להריץ. תריץ את הסקריפט פעמיים והוא ייכשל; תריץ terraform apply פעמיים, וההרצה השנייה תגיד 'No changes'.");
        if (pair === "cfn+tf") return t("💡 Both are declarative. CloudFormation keeps state for you and rolls back failed updates; Terraform keeps state in your backend, does not roll back, and works the same across clouds and SaaS (GitHub, Datadog, Cloudflare).", "💡 שניהם דקלרטיביים. CloudFormation שומר state בשבילך ועושה rollback לעדכונים שנכשלו; Terraform שומר state ב-backend שלך, לא עושה rollback, ועובד אותו דבר בכל העננים וב-SaaS (GitHub, Datadog, Cloudflare).");
        return t("💡 Terraform's azurerm provider talks to the same Azure Resource Manager API as Bicep. Names differ (snake_case vs the API's camelCase), and Terraform needs a state file while Bicep doesn't.", "💡 ה-provider של azurerm ב-Terraform מדבר עם אותו API של Azure Resource Manager כמו Bicep. השמות שונים (snake_case מול camelCase של ה-API), ו-Terraform צריך קובץ state ו-Bicep לא.");
      };

      const views = {
        code() {
          pickPair();
          body.innerHTML = `<div class="sim-controls">
              <label>${t("Resource", "משאב")}<select id="res">${Object.entries(RES).map(([k, r]) => `<option value="${k}" ${k === st.res ? "selected" : ""}>${r.icon} ${esc(L(r.name))}</option>`).join("")}</select></label>
              <label>${t("Cloud", "ענן")}<select id="cloud">${Object.entries(CLOUDS).map(([k, c]) => `<option value="${k}" ${k === st.cloud ? "selected" : ""}>${c}</option>`).join("")}</select></label>
            </div>
            <div class="sim-lesson" style="margin-bottom:10px">${insight()}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">${toolCol("left")}${toolCol("right")}</div>
            <h4 style="margin:14px 0 6px">☁️ ${t("How this resource differs across clouds", "במה המשאב הזה שונה בין העננים")}</h4>
            <ul>${NOTES[st.res].map(n => `<li>${esc(L(n))}</li>`).join("")}</ul>`;
          $("#res").onchange = (e) => { st.res = e.target.value; render(); };
          $("#cloud").onchange = (e) => { st.cloud = e.target.value; render(); };
          body.querySelectorAll("select[data-side]").forEach(s => s.onchange = (e) => {
            const side = e.target.dataset.side, other = side === "left" ? "right" : "left";
            if (e.target.value === st[other]) st[other] = st[side];
            st[side] = e.target.value; render();
          });
        },
        rosetta() {
          body.innerHTML = `<p class="muted">${t("The same idea written in each language. Most IaC skill transfers: once you know what a reference, a loop and a module are, a new tool is just new syntax.", "אותו רעיון בכל שפה. רוב הידע ב-IaC עובר בין כלים: ברגע שאתה יודע מה זה הפניה, לולאה ו-module, כלי חדש הוא רק תחביר חדש.")}</p>` +
            ROSETTA.map(r => `<div class="card" style="margin:10px 0;padding:12px"><h4 style="margin:0 0 8px">${esc(L(r.k))}</h4>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px">${RCOLS.map(([id, nm]) => `<div style="min-width:0"><span class="tag">${nm}</span><pre style="font-size:.78em;margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere">${highlight(r[id])}</pre></div>`).join("")}</div>
              <p style="margin:8px 0 0">💡 ${esc(L(r.note))}</p></div>`).join("");
        },
        life() {
          const q = LIFE[st.life];
          body.innerHTML = `<div class="sim-controls"><label>${t("Situation", "מצב")}<select id="lifeq">${LIFE.map((x, i) => `<option value="${i}" ${i === st.life ? "selected" : ""}>${esc(L(x.k))}</option>`).join("")}</select></label></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${Object.keys(TOOLS).map(id => `<div class="card" style="padding:12px"><b dir="ltr">${esc(TOOLS[id].name)}</b><p style="margin:6px 0 0">${esc(L(q.a[id]))}</p></div>`).join("")}</div>
            <div class="sim-lesson" style="margin-top:12px">${t("🧠 The two questions that predict a tool's behavior: <b>where is the state?</b> (your file, the cloud's stack, or nowhere) and <b>is the code the complete truth?</b> (Terraform: yes; ARM Incremental: only for what it mentions).", "🧠 שתי השאלות שמנבאות איך כלי יתנהג: <b>איפה ה-state?</b> (קובץ שלך, stack אצל הענן, או בשום מקום) ו-<b>האם הקוד הוא כל האמת?</b> (ב-Terraform כן; ב-ARM Incremental רק לגבי מה שמוזכר בו).")}</div>`;
          $("#lifeq").onchange = (e) => { st.life = +e.target.value; render(); };
        },
        map() {
          body.innerHTML = `<div class="sim-controls">
              <label>${t("Search (any cloud's name or a Terraform type)", "חיפוש (שם בכל ענן או סוג משאב ב-Terraform)")}<input type="text" id="mq" value="${esc(st.rq)}" placeholder="e.g. NAT, aws_lb, Key Vault" style="min-width:240px"></label>
              <label>${t("Area", "תחום")}<select id="mcat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === st.cat ? "selected" : ""}>${esc(L(v))}</option>`).join("")}</select></label></div>
            <div id="mrows"></div>`;
          const draw = () => {
            const q = st.rq.trim().toLowerCase();
            const rows = MAP.filter(r => (st.cat === "all" || r[0] === st.cat) && (!q || [L(r[1]), r[1].en, r[2], r[3], r[4], L(r[5])].join(" ").toLowerCase().includes(q)));
            const cell = (s) => { const [svc, tf] = s.split(" · "); return `<div><b>${esc(svc)}</b>${tf ? `<div style="font-family:var(--mono,monospace);font-size:.8em;opacity:.8;overflow-wrap:anywhere">${esc(tf)}</div>` : ""}</div>`; };
            $("#mrows").innerHTML = rows.length ? `<div style="overflow-x:auto"><table style="width:100%"><tr><th>${t("Concept", "מושג")}</th><th dir="ltr">AWS</th><th dir="ltr">Azure</th><th dir="ltr">Google Cloud</th></tr>` +
              rows.map(r => `<tr><td><b>${esc(L(r[1]))}</b><div class="muted small">${esc(L(r[5]))}</div></td><td dir="ltr" style="text-align:left">${cell(r[2])}</td><td dir="ltr" style="text-align:left">${cell(r[3])}</td><td dir="ltr" style="text-align:left">${cell(r[4])}</td></tr>`).join("") + `</table></div>
              <p class="muted small">${t(`${rows.length} of ${MAP.length} concepts. Monospace = the main Terraform resource type.`, `${rows.length} מתוך ${MAP.length} מושגים. גופן קבוע = סוג המשאב העיקרי ב-Terraform.`)}</p>`
              : `<p class="muted">${t("No match.", "אין התאמה.")}</p>`;
          };
          $("#mq").oninput = (e) => { st.rq = e.target.value; draw(); };
          $("#mcat").onchange = (e) => { st.cat = e.target.value; draw(); };
          draw();
        }
      };
      const render = () => {
        el.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("primary", b.dataset.tab === st.tab));
        views[st.tab]();
      };
      el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { st.tab = b.dataset.tab; render(); });
      render();
      return () => {};
    }
  };
})();
