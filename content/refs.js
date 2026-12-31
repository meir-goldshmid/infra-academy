// Official sources per lesson id, shown as "Go deeper: official sources".
// Each list: 2-4 official docs / RFCs / man pages / project docs. Check with: node tools/check-refs.js [id]
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "ai-agent-evals": [
    {"t":"Anthropic docs: Define success criteria and build evaluations","u":"https://docs.anthropic.com/en/docs/test-and-evaluate/develop-tests"},
    {"t":"Anthropic: Demystifying evals for AI agents","u":"https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents"},
    {"t":"OpenTelemetry: GenAI semantic conventions","u":"https://github.com/open-telemetry/semantic-conventions-genai"}
  ],
  "ai-agent-infra-mcp": [
    {"t":"Model Context Protocol specification","u":"https://modelcontextprotocol.io/specification/latest"},
    {"t":"MCP docs: Introduction","u":"https://modelcontextprotocol.io/docs/getting-started/intro"},
    {"t":"Anthropic: Building effective agents","u":"https://www.anthropic.com/engineering/building-effective-agents"}
  ],
  "ai-agent-runtime": [
    {"t":"Anthropic docs: Tool use overview","u":"https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview"},
    {"t":"Anthropic: Building effective agents","u":"https://www.anthropic.com/engineering/building-effective-agents"},
    {"t":"gVisor docs","u":"https://gvisor.dev/docs/"},
    {"t":"Firecracker microVM","u":"https://firecracker-microvm.github.io/"}
  ],
  "ai-agents-patterns": [
    {"t":"Anthropic: Building effective agents","u":"https://www.anthropic.com/research/building-effective-agents"},
    {"t":"Yao et al.: ReAct (paper)","u":"https://arxiv.org/abs/2210.03629"},
    {"t":"Anthropic docs: Tool use overview","u":"https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview"}
  ],
  "ai-aiops-oncall": [
    {"t":"Google SRE book: Effective Troubleshooting","u":"https://sre.google/sre-book/effective-troubleshooting/"},
    {"t":"Google SRE book: Being On-Call","u":"https://sre.google/sre-book/being-on-call/"},
    {"t":"Google SRE book: Monitoring Distributed Systems","u":"https://sre.google/sre-book/monitoring-distributed-systems/"}
  ],
  "ai-assisted-engineering": [
    {"t":"Anthropic: Claude Code overview","u":"https://docs.anthropic.com/en/docs/claude-code/overview"},
    {"t":"Anthropic: Claude Code security","u":"https://docs.anthropic.com/en/docs/claude-code/security"},
    {"t":"DORA: Capabilities","u":"https://dora.dev/capabilities/"}
  ],
  "ai-finetune-vs-rag": [
    {"t":"Anthropic docs: Prompt engineering overview","u":"https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview"},
    {"t":"Paper: Retrieval-Augmented Generation (Lewis et al.)","u":"https://arxiv.org/abs/2005.11401"},
    {"t":"Paper: LoRA","u":"https://arxiv.org/abs/2106.09685"}
  ],
  "ai-gateway-design": [
    {"t":"LiteLLM docs: Proxy","u":"https://docs.litellm.ai/docs/simple_proxy"},
    {"t":"Anthropic docs: Rate limits","u":"https://docs.anthropic.com/en/api/rate-limits"},
    {"t":"Anthropic docs: Prompt caching","u":"https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching"},
    {"t":"OpenTelemetry: GenAI semantic conventions","u":"https://github.com/open-telemetry/semantic-conventions-genai"}
  ],
  "ai-gpu-clusters": [
    {"t":"Paper: ZeRO memory optimizations","u":"https://arxiv.org/abs/1910.02054"},
    {"t":"Paper: Megatron-LM scaling","u":"https://arxiv.org/abs/2104.04473"},
    {"t":"NVIDIA docs: NCCL user guide","u":"https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/index.html"}
  ],
  "ai-llm-serving": [
    {"t":"vLLM docs: PagedAttention","u":"https://docs.vllm.ai/en/latest/design/paged_attention/"},
    {"t":"Kwon et al.: PagedAttention (paper)","u":"https://arxiv.org/abs/2309.06180"},
    {"t":"Dao et al.: FlashAttention (paper)","u":"https://arxiv.org/abs/2205.14135"}
  ],
  "ai-llmops": [
    {"t":"OpenTelemetry: GenAI semantic conventions","u":"https://github.com/open-telemetry/semantic-conventions-genai"},
    {"t":"Anthropic docs: Develop tests (evals)","u":"https://platform.claude.com/docs/en/test-and-evaluate/develop-tests"},
    {"t":"LiteLLM docs: Proxy server","u":"https://docs.litellm.ai/docs/simple_proxy"}
  ],
  "ai-mcp-servers": [
    {"t":"MCP: Specification","u":"https://modelcontextprotocol.io/specification/2026-07-28"},
    {"t":"MCP: Security best practices","u":"https://modelcontextprotocol.io/docs/draft/tutorials/security/security_best_practices"},
    {"t":"MCP: Authorization","u":"https://modelcontextprotocol.io/specification/draft/basic/authorization"}
  ],
  "ai-platform-paved-road": [
    {"t":"Anthropic docs: Models overview","u":"https://docs.anthropic.com/en/docs/about-claude/models/overview"},
    {"t":"Anthropic docs: Prompt caching","u":"https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching"},
    {"t":"CNCF: Platforms White Paper","u":"https://tag-app-delivery.cncf.io/whitepapers/platforms/"},
    {"t":"Backstage docs: What is Backstage","u":"https://backstage.io/docs/overview/what-is-backstage"}
  ],
  "ai-rag-deep": [
    {"t":"Anthropic: Contextual Retrieval","u":"https://www.anthropic.com/research/contextual-retrieval"},
    {"t":"Lewis et al.: RAG (paper)","u":"https://arxiv.org/abs/2005.11401"},
    {"t":"Cormack et al.: Reciprocal Rank Fusion","u":"https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf"}
  ],
  "ai-security-practice": [
    {"t":"OWASP: Top 10 for LLM Applications","u":"https://owasp.org/www-project-top-10-for-large-language-model-applications/"},
    {"t":"OWASP: LLM Prompt Injection Prevention Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html"},
    {"t":"NIST: AI Risk Management Framework","u":"https://www.nist.gov/itl/ai-risk-management-framework"}
  ],
  "algo-edit-distance": [
    {"t":"Wikipedia: Levenshtein distance","u":"https://en.wikipedia.org/wiki/Levenshtein_distance"},
    {"t":"Elasticsearch docs: Fuzzy query","u":"https://www.elastic.co/guide/en/elasticsearch/reference/current/query-dsl-fuzzy-query.html"},
    {"t":"PostgreSQL docs: pg_trgm","u":"https://www.postgresql.org/docs/current/pgtrgm.html"}
  ],
  "algo-search-ranking": [
    {"t":"Elastic: Practical BM25 (algorithm and variables)","u":"https://www.elastic.co/blog/practical-bm25-part-2-the-bm25-algorithm-and-its-variables"},
    {"t":"Stanford CS276: Information Retrieval and Web Search","u":"https://web.stanford.edu/class/cs276/"}
  ],
  "algo-similarity-dedup": [
    {"t":"Paper: HyperLogLog (Flajolet et al.)","u":"https://algo.inria.fr/flajolet/Publications/FlFuGaMe07.pdf"},
    {"t":"Redis docs: Bloom filter","u":"https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/"}
  ],
  "ansible-hands-on": [
    {"t":"Ansible docs: Intro to playbooks","u":"https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_intro.html"},
    {"t":"Ansible docs: Roles","u":"https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_reuse_roles.html"},
    {"t":"Ansible docs: Vault","u":"https://docs.ansible.com/ansible/latest/vault_guide/index.html"},
    {"t":"Ansible docs: Building an inventory","u":"https://docs.ansible.com/ansible/latest/inventory_guide/intro_inventory.html"}
  ],
  "api-gateway-production": [
    {"t":"Kubernetes docs: Gateway API","u":"https://kubernetes.io/docs/concepts/services-networking/gateway/"},
    {"t":"Gateway API project docs","u":"https://gateway-api.sigs.k8s.io/"},
    {"t":"Envoy docs: Global rate limiting","u":"https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting"}
  ],
  "arch-api-gateway": [
    {"t":"microservices.io: API Gateway pattern","u":"https://microservices.io/patterns/apigateway.html"},
    {"t":"Istio docs: Architecture","u":"https://istio.io/latest/docs/ops/deployment/architecture/"},
    {"t":"Sam Newman: Backends for Frontends","u":"https://samnewman.io/patterns/architectural/bff/"}
  ],
  "arch-brokers": [
    {"t":"Apache Kafka docs: Introduction","u":"https://kafka.apache.org/documentation/#introduction"},
    {"t":"RabbitMQ docs: AMQP 0-9-1 concepts","u":"https://www.rabbitmq.com/tutorials/amqp-concepts"},
    {"t":"AWS docs: What is Amazon SNS","u":"https://docs.aws.amazon.com/sns/latest/dg/welcome.html"}
  ],
  "arch-caching": [
    {"t":"Redis docs: Key eviction","u":"https://redis.io/docs/latest/develop/reference/eviction/"},
    {"t":"AWS: Caching best practices","u":"https://aws.amazon.com/caching/best-practices/"},
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"}
  ],
  "arch-durable-execution": [
    {"t":"Temporal docs: What is Temporal","u":"https://docs.temporal.io/temporal"},
    {"t":"Temporal docs: Workflow Definition","u":"https://docs.temporal.io/workflow-definition"},
    {"t":"Celery docs: Tasks","u":"https://docs.celeryq.dev/en/stable/userguide/tasks.html"},
    {"t":"Microsoft Learn: Saga pattern","u":"https://learn.microsoft.com/en-us/azure/architecture/patterns/saga"}
  ],
  "arch-event-driven": [
    {"t":"Martin Fowler: Event Sourcing","u":"https://martinfowler.com/eaaDev/EventSourcing.html"},
    {"t":"Martin Fowler: CQRS","u":"https://martinfowler.com/bliki/CQRS.html"},
    {"t":"microservices.io: Saga pattern","u":"https://microservices.io/patterns/data/saga.html"},
    {"t":"microservices.io: Transactional outbox","u":"https://microservices.io/patterns/data/transactional-outbox.html"}
  ],
  "arch-feature-flags": [
    {"t":"Martin Fowler: Feature Toggles","u":"https://martinfowler.com/articles/feature-toggles.html"},
    {"t":"OpenFeature docs: Introduction","u":"https://openfeature.dev/docs/reference/intro/"},
    {"t":"Martin Fowler: Canary Release","u":"https://martinfowler.com/bliki/CanaryRelease.html"}
  ],
  "arch-graphql-production": [
    {"t":"GraphQL: Best practices","u":"https://graphql.org/learn/best-practices/"},
    {"t":"GraphQL: Specification","u":"https://spec.graphql.org/October2021/"},
    {"t":"OWASP: GraphQL Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html"}
  ],
  "arch-monolith-vs-microservices": [
    {"t":"Martin Fowler: Microservices","u":"https://martinfowler.com/articles/microservices.html"},
    {"t":"Martin Fowler: MonolithFirst","u":"https://martinfowler.com/bliki/MonolithFirst.html"},
    {"t":"microservices.io: Microservice architecture","u":"https://microservices.io/patterns/microservices.html"}
  ],
  "arch-queues": [
    {"t":"AWS docs: SQS dead-letter queues","u":"https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html"},
    {"t":"RabbitMQ docs: Reliability Guide","u":"https://www.rabbitmq.com/docs/reliability"},
    {"t":"AWS docs: SQS visibility timeout","u":"https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html"}
  ],
  "arch-resilience": [
    {"t":"Google SRE book: Handling Overload","u":"https://sre.google/sre-book/handling-overload/"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"},
    {"t":"Martin Fowler: Circuit Breaker","u":"https://martinfowler.com/bliki/CircuitBreaker.html"},
    {"t":"AWS Builders Library: Timeouts, retries and backoff with jitter","u":"https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/"}
  ],
  "arch-scaling": [
    {"t":"AKF Partners: The Scale Cube","u":"https://akfpartners.com/growth-blog/scale-cube"},
    {"t":"Google SRE book: Load Balancing at the Frontend","u":"https://sre.google/sre-book/load-balancing-frontend/"},
    {"t":"AWS Well-Architected: Performance Efficiency Pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/performance-efficiency-pillar/welcome.html"}
  ],
  "arch-service-discovery": [
    {"t":"Kubernetes docs: DNS for Services and Pods","u":"https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/"},
    {"t":"Consul docs: Service discovery","u":"https://developer.hashicorp.com/consul/docs/use-case/service-discovery"},
    {"t":"RFC 2782: DNS SRV","u":"https://www.rfc-editor.org/rfc/rfc2782"}
  ],
  "arch-sync-vs-async": [
    {"t":"Martin Fowler: What do you mean by Event-Driven?","u":"https://martinfowler.com/articles/201701-event-driven.html"},
    {"t":"microservices.io: Messaging","u":"https://microservices.io/patterns/communication-style/messaging.html"},
    {"t":"Enterprise Integration Patterns: Messaging","u":"https://www.enterpriseintegrationpatterns.com/patterns/messaging/"}
  ],
  "arch-wasm-edge": [
    {"t":"WebAssembly: Core specification","u":"https://webassembly.github.io/spec/core/"},
    {"t":"WASI: Introduction","u":"https://wasi.dev/"},
    {"t":"Cloudflare docs: How Workers works","u":"https://developers.cloudflare.com/workers/reference/how-workers-works/"}
  ],
  "atomics-optimistic-concurrency": [
    {"t":"Kubernetes docs: API concepts (resource versions)","u":"https://kubernetes.io/docs/reference/using-api/api-concepts/#resource-versions"},
    {"t":"Go: sync/atomic","u":"https://pkg.go.dev/sync/atomic"},
    {"t":"etcd docs: API guarantees","u":"https://etcd.io/docs/latest/learning/api_guarantees/"}
  ],
  "aws-detective-security": [
    {"t":"Amazon GuardDuty: Finding types","u":"https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-active.html"},
    {"t":"AWS Security Hub CSPM: Introduction","u":"https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html"},
    {"t":"IAM Access Analyzer: Using AWS IAM Access Analyzer","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html"}
  ],
  "aws-ec2-auto-scaling": [
    {"t":"Amazon EC2 Auto Scaling: Choose your scaling method","u":"https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scale-based-on-demand.html"},
    {"t":"Amazon EC2 Auto Scaling: Lifecycle hooks","u":"https://docs.aws.amazon.com/autoscaling/ec2/userguide/lifecycle-hooks.html"},
    {"t":"Amazon EC2 Auto Scaling: Use an instance refresh","u":"https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html"}
  ],
  "aws-eks-production": [
    {"t":"EKS Best Practices Guides","u":"https://docs.aws.amazon.com/eks/latest/best-practices/introduction.html"},
    {"t":"eksctl docs","u":"https://eksctl.io/"},
    {"t":"EKS docs: What is Amazon EKS","u":"https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html"}
  ],
  "aws-for-azure-engineers": [
    {"t":"Microsoft Learn: Azure and AWS services comparison","u":"https://learn.microsoft.com/en-us/azure/architecture/aws-professional/services"},
    {"t":"AWS docs: IAM user guide","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html"},
    {"t":"AWS docs: What is Amazon VPC","u":"https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html"}
  ],
  "aws-networking-edge": [
    {"t":"AWS docs: What is Transit Gateway","u":"https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html"},
    {"t":"AWS docs: What is AWS PrivateLink","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html"},
    {"t":"Route 53 docs: Choosing a routing policy","u":"https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html"}
  ],
  "bits-bytes-units": [
    {"t":"NIST: Prefixes for binary multiples","u":"https://physics.nist.gov/cuu/Units/binary.html"},
    {"t":"Wikipedia: Binary prefix","u":"https://en.wikipedia.org/wiki/Binary_prefix"},
    {"t":"AWS docs: EBS volume types","u":"https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html"}
  ],
  "caching-deep": [
    {"t":"Redis docs: Client-side caching","u":"https://redis.io/docs/latest/develop/clients/client-side-caching/"},
    {"t":"Redis docs: Eviction","u":"https://redis.io/docs/latest/develop/reference/eviction/"},
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"},
    {"t":"AWS Builders Library: Caching challenges and strategies","u":"https://aws.amazon.com/builders-library/caching-challenges-and-strategies/"}
  ],
  "cdn-production": [
    {"t":"CloudFront docs: Understand the cache key","u":"https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/controlling-the-cache-key.html"},
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"},
    {"t":"CloudFront docs: Origin Shield","u":"https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/origin-shield.html"},
    {"t":"CloudFront docs: Invalidate files","u":"https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html"}
  ],
  "cicd-aws-eks-pipeline": [
    {"t":"GitHub docs: OIDC in Amazon Web Services","u":"https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services"},
    {"t":"Amazon ECR user guide","u":"https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html"},
    {"t":"Argo CD docs: Understand the basics","u":"https://argo-cd.readthedocs.io/en/stable/understand_the_basics/"},
    {"t":"GitHub docs: Understanding GitHub Actions","u":"https://docs.github.com/en/actions/get-started/understand-github-actions"}
  ],
  "cicd-github-actions": [
    {"t":"GitHub docs: Security hardening for GitHub Actions","u":"https://docs.github.com/en/actions/reference/security/secure-use"},
    {"t":"GitHub docs: OpenID Connect","u":"https://docs.github.com/en/actions/concepts/security/openid-connect"},
    {"t":"GitHub docs: Workflow syntax","u":"https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax"}
  ],
  "cloud-ai-platforms": [
    {"t":"AWS docs: What is Amazon Bedrock","u":"https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html"},
    {"t":"Microsoft Learn: What is Azure OpenAI","u":"https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure"},
    {"t":"Google Cloud docs: Vertex AI overview","u":"https://docs.cloud.google.com/gemini-enterprise-agent-platform/machine-learning"}
  ],
  "cloud-airgapped": [
    {"t":"Kubernetes docs: Pull an image from a private registry","u":"https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/"},
    {"t":"Harbor docs","u":"https://goharbor.io/docs/"},
    {"t":"RKE2 docs: Air-Gap install","u":"https://docs.rke2.io/install/airgap"},
    {"t":"Sigstore docs","u":"https://docs.sigstore.dev/"}
  ],
  "cloud-aws-iam-deep": [
    {"t":"AWS docs: Policy evaluation logic","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html"},
    {"t":"AWS docs: Permissions boundaries","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html"},
    {"t":"AWS docs: Service control policies","u":"https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html"}
  ],
  "cloud-big3-services-compare": [
    {"t":"Microsoft Learn: Azure and AWS services comparison","u":"https://learn.microsoft.com/en-us/azure/architecture/aws-professional/services"},
    {"t":"Google Cloud: AWS, Azure, GCP service comparison","u":"https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison"},
    {"t":"AWS Well-Architected Framework","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html"}
  ],
  "cloud-cicd": [
    {"t":"Argo CD docs","u":"https://argo-cd.readthedocs.io/en/stable/"},
    {"t":"OpenGitOps: Principles","u":"https://opengitops.dev/"},
    {"t":"GitHub Actions docs: Understanding GitHub Actions","u":"https://docs.github.com/en/actions/get-started/understanding-github-actions"}
  ],
  "cloud-commitments": [
    {"t":"AWS docs: Savings Plans","u":"https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html"},
    {"t":"GCP docs: Committed use discounts","u":"https://cloud.google.com/docs/cuds"},
    {"t":"FinOps Foundation: Framework","u":"https://www.finops.org/framework/"}
  ],
  "cloud-data-transfer-costs": [
    {"t":"AWS: EC2 data transfer pricing","u":"https://aws.amazon.com/ec2/pricing/on-demand/"},
    {"t":"AWS docs: VPC endpoints","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints.html"},
    {"t":"GCP docs: Network pricing","u":"https://cloud.google.com/vpc/network-pricing"}
  ],
  "cloud-engineer-access": [
    {"t":"AWS docs: Session Manager","u":"https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html"},
    {"t":"AWS docs: IAM Identity Center","u":"https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html"},
    {"t":"Google Research: BeyondCorp","u":"https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/"}
  ],
  "cloud-event-services": [
    {"t":"AWS docs: What is Amazon SQS","u":"https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html"},
    {"t":"AWS docs: What is EventBridge","u":"https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html"},
    {"t":"Google Cloud docs: Pub/Sub overview","u":"https://docs.cloud.google.com/pubsub/docs/overview"}
  ],
  "cloud-finops": [
    {"t":"FinOps Foundation: Framework","u":"https://www.finops.org/framework/"},
    {"t":"AWS: Cost Optimization Pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html"},
    {"t":"AWS: EC2 purchasing options","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html"}
  ],
  "cloud-hybrid-edge": [
    {"t":"AWS Storage Gateway User Guide: What is Storage Gateway?","u":"https://docs.aws.amazon.com/storagegateway/latest/userguide/WhatIsStorageGateway.html"},
    {"t":"AWS Outposts User Guide: What is AWS Outposts?","u":"https://docs.aws.amazon.com/outposts/latest/userguide/what-is-outposts.html"},
    {"t":"AWS Local Zones User Guide: What is AWS Local Zones?","u":"https://docs.aws.amazon.com/local-zones/latest/ug/what-is-aws-local-zones.html"}
  ],
  "cloud-iac": [
    {"t":"Terraform docs: Introduction","u":"https://developer.hashicorp.com/terraform/intro"},
    {"t":"Terraform docs: State","u":"https://developer.hashicorp.com/terraform/language/state"},
    {"t":"Terraform docs: Modules","u":"https://developer.hashicorp.com/terraform/language/modules"}
  ],
  "cloud-iam-security": [
    {"t":"AWS IAM: Security best practices","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html"},
    {"t":"AWS IAM: Policy evaluation logic","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html"},
    {"t":"Azure RBAC overview","u":"https://learn.microsoft.com/en-us/azure/role-based-access-control/overview"}
  ],
  "cloud-landing-zones": [
    {"t":"AWS Whitepaper: Organizing your AWS environment","u":"https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html"},
    {"t":"AWS docs: Service control policies","u":"https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html"},
    {"t":"Microsoft Learn: Azure landing zones","u":"https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/landing-zone/"}
  ],
  "cloud-managed-k8s-compare": [
    {"t":"AWS docs: What is Amazon EKS","u":"https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html"},
    {"t":"Microsoft Learn: AKS core concepts","u":"https://learn.microsoft.com/en-us/azure/aks/core-aks-concepts"},
    {"t":"Google Cloud docs: GKE overview","u":"https://docs.cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview"}
  ],
  "cloud-migration-strategy": [
    {"t":"AWS Prescriptive Guidance: Migration strategies (the 7 Rs)","u":"https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html"},
    {"t":"AWS Transform MGN User Guide: What is MGN?","u":"https://docs.aws.amazon.com/mgn/latest/ug/what-is-mgn.html"},
    {"t":"AWS DMS User Guide: Creating tasks for ongoing replication (CDC)","u":"https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Task.CDC.html"}
  ],
  "cloud-models": [
    {"t":"NIST SP 800-145: Definition of Cloud Computing","u":"https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-145.pdf"},
    {"t":"AWS: Shared Responsibility Model","u":"https://aws.amazon.com/compliance/shared-responsibility-model/"},
    {"t":"Azure: Shared responsibility in the cloud","u":"https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility"}
  ],
  "cloud-provider-map": [
    {"t":"Azure: Azure for AWS professionals","u":"https://learn.microsoft.com/en-us/azure/architecture/aws-professional/services"},
    {"t":"Google Cloud: AWS, Azure, GCP service comparison","u":"https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison"}
  ],
  "cloud-regions-azs": [
    {"t":"AWS docs: Regions and Availability Zones","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html"},
    {"t":"Azure: Regions and availability zones","u":"https://learn.microsoft.com/en-us/azure/reliability/availability-zones-overview"},
    {"t":"Google Cloud: Geography and regions","u":"https://cloud.google.com/docs/geography-and-regions"}
  ],
  "cloud-secrets-management": [
    {"t":"Vault docs: Lease, Renew, and Revoke","u":"https://developer.hashicorp.com/vault/docs/concepts/lease"},
    {"t":"AWS Secrets Manager: Rotate secrets","u":"https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html"},
    {"t":"Kubernetes docs: Good practices for Secrets","u":"https://kubernetes.io/docs/concepts/security/secrets-good-practices/"}
  ],
  "cloud-serverless": [
    {"t":"AWS Lambda: Developer Guide","u":"https://docs.aws.amazon.com/lambda/latest/dg/welcome.html"},
    {"t":"AWS Lambda: Execution environment lifecycle","u":"https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html"},
    {"t":"Google Cloud Run docs","u":"https://cloud.google.com/run/docs/overview/what-is-cloud-run"}
  ],
  "cloud-spot-instances": [
    {"t":"AWS docs: Spot Instances","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html"},
    {"t":"AWS docs: Spot Instance interruptions","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-interruptions.html"},
    {"t":"GCP docs: Spot VMs","u":"https://cloud.google.com/compute/docs/instances/spot"}
  ],
  "cloud-storage": [
    {"t":"AWS docs: Amazon S3 User Guide","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html"},
    {"t":"AWS docs: EBS volume types","u":"https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html"},
    {"t":"AWS docs: What is Amazon EFS","u":"https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html"}
  ],
  "cloud-storage-lifecycle": [
    {"t":"AWS docs: S3 storage classes","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html"},
    {"t":"AWS docs: S3 Lifecycle","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html"},
    {"t":"AWS docs: S3 Replication","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html"}
  ],
  "cloud-well-architected": [
    {"t":"AWS Well-Architected Framework","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/framework.html"},
    {"t":"Microsoft Learn: Azure Well-Architected Framework","u":"https://learn.microsoft.com/en-us/azure/well-architected/"},
    {"t":"Google Cloud: Architecture Framework","u":"https://docs.cloud.google.com/architecture/framework"}
  ],
  "compilers-how-code-runs": [
    {"t":"Crafting Interpreters","u":"https://craftinginterpreters.com/"},
    {"t":"V8 docs: TurboFan","u":"https://v8.dev/docs/turbofan"},
    {"t":"Python docs: dis module","u":"https://docs.python.org/3/library/dis.html"}
  ],
  "compliance-for-engineers": [
    {"t":"AICPA: SOC 2","u":"https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2"},
    {"t":"NIST: SP 800-53 Rev. 5","u":"https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final"},
    {"t":"AWS: Compliance programs","u":"https://aws.amazon.com/compliance/programs/"}
  ],
  "container-builds-buildkit": [
    {"t":"Docker docs: BuildKit","u":"https://docs.docker.com/build/buildkit/"},
    {"t":"Docker docs: Build cache","u":"https://docs.docker.com/build/cache/"},
    {"t":"Docker docs: Multi-platform builds","u":"https://docs.docker.com/build/building/multi-platform/"}
  ],
  "container-internals": [
    {"t":"man7: namespaces(7)","u":"https://man7.org/linux/man-pages/man7/namespaces.7.html"},
    {"t":"man7: cgroups(7)","u":"https://man7.org/linux/man-pages/man7/cgroups.7.html"},
    {"t":"Docker docs: OverlayFS storage driver","u":"https://docs.docker.com/engine/storage/drivers/overlayfs-driver/"}
  ],
  "container-registries": [
    {"t":"OCI: Distribution Spec","u":"https://github.com/opencontainers/distribution-spec/blob/main/spec.md"},
    {"t":"Docker docs: Registry mirror","u":"https://docs.docker.com/docker-hub/image-library/mirror/"}
  ],
  "container-runtimes-oci": [
    {"t":"OCI: Runtime Spec","u":"https://github.com/opencontainers/runtime-spec/blob/main/spec.md"},
    {"t":"OCI: Image Spec","u":"https://github.com/opencontainers/image-spec/blob/main/spec.md"},
    {"t":"containerd docs: Getting started","u":"https://github.com/containerd/containerd/blob/main/docs/getting-started.md"}
  ],
  "container-sbom-101": [
    {"t":"CISA: Software Bill of Materials (SBOM)","u":"https://www.cisa.gov/sbom"},
    {"t":"CycloneDX: Specification overview","u":"https://cyclonedx.org/specification/overview/"},
    {"t":"Sigstore docs: Signing containers with cosign","u":"https://docs.sigstore.dev/cosign/signing/signing_with_containers/"},
    {"t":"CISA: Known Exploited Vulnerabilities Catalog","u":"https://www.cisa.gov/known-exploited-vulnerabilities-catalog"}
  ],
  "container-security": [
    {"t":"Docker docs: Docker Engine security","u":"https://docs.docker.com/engine/security/"},
    {"t":"OWASP: Docker Security Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html"},
    {"t":"Docker docs: Rootless mode","u":"https://docs.docker.com/engine/security/rootless/"}
  ],
  "container-slim-images": [
    {"t":"Docker docs: Multi-stage builds","u":"https://docs.docker.com/build/building/multi-stage/"},
    {"t":"Google distroless README","u":"https://github.com/GoogleContainerTools/distroless"},
    {"t":"Chainguard Academy: Wolfi overview","u":"https://www.chainguard.dev/supply-chain-security-101/wolfi-overview"}
  ],
  "cpu": [
    {"t":"Linux kernel docs: Pressure Stall Information","u":"https://docs.kernel.org/accounting/psi.html"},
    {"t":"man7: sched(7)","u":"https://man7.org/linux/man-pages/man7/sched.7.html"}
  ],
  "crypto-encryption-practice": [
    {"t":"OWASP: Cryptographic Storage Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html"},
    {"t":"AWS docs: KMS concepts (envelope encryption)","u":"https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html"},
    {"t":"RFC 5116: AEAD","u":"https://www.rfc-editor.org/rfc/rfc5116"}
  ],
  "crypto-hashing-practice": [
    {"t":"OWASP: Password Storage Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"},
    {"t":"RFC 9106: Argon2","u":"https://www.rfc-editor.org/rfc/rfc9106"},
    {"t":"NIST: FIPS 180-4 SHS","u":"https://csrc.nist.gov/pubs/fips/180-4/upd1/final"}
  ],
  "data-cdc-debezium": [
    {"t":"Debezium docs: Architecture","u":"https://debezium.io/documentation/reference/stable/architecture.html"},
    {"t":"Debezium docs: PostgreSQL connector","u":"https://debezium.io/documentation/reference/stable/connectors/postgresql.html"},
    {"t":"PostgreSQL docs: Logical Decoding","u":"https://www.postgresql.org/docs/current/logicaldecoding.html"}
  ],
  "data-contracts-schema-registry": [
    {"t":"Confluent: Schema Registry concepts","u":"https://docs.confluent.io/platform/current/schema-registry/fundamentals/index.html"},
    {"t":"Confluent: Schema evolution and compatibility","u":"https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html"},
    {"t":"Avro: Specification","u":"https://avro.apache.org/docs/current/specification/"}
  ],
  "data-lakehouse-formats": [
    {"t":"Apache Iceberg: Table spec","u":"https://iceberg.apache.org/spec/"},
    {"t":"Delta Lake docs","u":"https://docs.delta.io/latest/index.html"},
    {"t":"Apache Hudi: Overview","u":"https://hudi.apache.org/docs/overview"}
  ],
  "data-quality-observability": [
    {"t":"Great Expectations docs","u":"https://docs.greatexpectations.io/docs/"},
    {"t":"OpenLineage docs","u":"https://openlineage.io/docs/"},
    {"t":"Airflow docs: Logging and Monitoring","u":"https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/logging-monitoring/index.html"}
  ],
  "data-stream-processing": [
    {"t":"Flink docs: Stateful Stream Processing","u":"https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/stateful-stream-processing/"},
    {"t":"Flink docs: Timely Stream Processing","u":"https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/"},
    {"t":"Kafka docs: Kafka Streams","u":"https://kafka.apache.org/documentation/streams/"}
  ],
  "data-wrangling-for-engineers": [
    {"t":"pandas docs: User guide","u":"https://pandas.pydata.org/docs/user_guide/index.html"},
    {"t":"DuckDB docs","u":"https://duckdb.org/docs/"},
    {"t":"Polars user guide","u":"https://docs.pola.rs/"},
    {"t":"NumPy docs: Broadcasting","u":"https://numpy.org/doc/stable/user/basics.broadcasting.html"}
  ],
  "datacenter-bare-metal": [
    {"t":"Google SRE book: The Production Environment","u":"https://sre.google/sre-book/production-environment/"},
    {"t":"OpenStack Ironic docs: Bare Metal service","u":"https://docs.openstack.org/ironic/latest/"},
    {"t":"Metal3 docs: Bare metal host management","u":"https://metal3.io/documentation.html"}
  ],
  "db-backups": [
    {"t":"PostgreSQL docs: Continuous Archiving and PITR","u":"https://www.postgresql.org/docs/current/continuous-archiving.html"},
    {"t":"PostgreSQL docs: Backup and Restore","u":"https://www.postgresql.org/docs/current/backup.html"},
    {"t":"AWS docs: RDS Point-in-time recovery","u":"https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html"}
  ],
  "db-cap": [
    {"t":"Brewer: CAP Twelve Years Later","u":"https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/"},
    {"t":"Dynamo paper (Amazon)","u":"https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf"},
    {"t":"Jepsen: Consistency Models","u":"https://jepsen.io/consistency"}
  ],
  "db-graph": [
    {"t":"Neo4j docs: Cypher manual","u":"https://neo4j.com/docs/cypher-manual/current/introduction/"},
    {"t":"Neo4j docs: Graph database concepts","u":"https://neo4j.com/docs/getting-started/get-started-with-neo4j/graph-database/"},
    {"t":"W3C: RDF 1.1 Primer","u":"https://www.w3.org/TR/rdf11-primer/"}
  ],
  "db-index-kinds": [
    {"t":"PostgreSQL docs: Indexes","u":"https://www.postgresql.org/docs/current/indexes.html"},
    {"t":"PostgreSQL docs: Index Types","u":"https://www.postgresql.org/docs/current/indexes-types.html"},
    {"t":"PostgreSQL docs: Partial Indexes","u":"https://www.postgresql.org/docs/current/indexes-partial.html"}
  ],
  "db-indexes": [
    {"t":"PostgreSQL docs: Indexes","u":"https://www.postgresql.org/docs/current/indexes.html"},
    {"t":"PostgreSQL docs: Index Types","u":"https://www.postgresql.org/docs/current/indexes-types.html"},
    {"t":"PostgreSQL docs: Using EXPLAIN","u":"https://www.postgresql.org/docs/current/using-explain.html"}
  ],
  "db-managed-cloud": [
    {"t":"AWS docs: Aurora storage and reliability","u":"https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html"},
    {"t":"Google Cloud docs: Cloud SQL high availability","u":"https://docs.cloud.google.com/sql/docs/postgres/high-availability"}
  ],
  "db-mongodb": [
    {"t":"MongoDB docs: Replication","u":"https://www.mongodb.com/docs/manual/replication/"},
    {"t":"MongoDB docs: Sharding","u":"https://www.mongodb.com/docs/manual/sharding/"},
    {"t":"MongoDB docs: Indexes","u":"https://www.mongodb.com/docs/manual/indexes/"}
  ],
  "db-olap-columnar": [
    {"t":"ClickHouse docs: MergeTree","u":"https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree"},
    {"t":"Apache Parquet docs: File format","u":"https://parquet.apache.org/docs/file-format/"},
    {"t":"Google Cloud docs: BigQuery storage overview","u":"https://docs.cloud.google.com/bigquery/docs/storage_overview"}
  ],
  "db-operations": [
    {"t":"PostgreSQL docs: Routine Vacuuming","u":"https://www.postgresql.org/docs/current/routine-vacuuming.html"},
    {"t":"PostgreSQL docs: Monitoring Database Activity","u":"https://www.postgresql.org/docs/current/monitoring.html"},
    {"t":"PostgreSQL docs: Server Configuration","u":"https://www.postgresql.org/docs/current/runtime-config.html"}
  ],
  "db-partitioning": [
    {"t":"PostgreSQL docs: Table Partitioning","u":"https://www.postgresql.org/docs/current/ddl-partitioning.html"},
    {"t":"Citus docs: Choosing distribution column","u":"https://docs.citusdata.com/en/stable/sharding/data_modeling.html"}
  ],
  "db-postgres-ha-patroni": [
    {"t":"Patroni docs","u":"https://patroni.readthedocs.io/en/latest/"},
    {"t":"PostgreSQL docs: High Availability","u":"https://www.postgresql.org/docs/current/high-availability.html"},
    {"t":"PostgreSQL docs: Log-Shipping Standby Servers","u":"https://www.postgresql.org/docs/current/warm-standby.html"}
  ],
  "db-query-debugging": [
    {"t":"PostgreSQL docs: Using EXPLAIN","u":"https://www.postgresql.org/docs/current/using-explain.html"},
    {"t":"PostgreSQL docs: pg_stat_statements","u":"https://www.postgresql.org/docs/current/pgstatstatements.html"},
    {"t":"PostgreSQL docs: Explicit Locking","u":"https://www.postgresql.org/docs/current/explicit-locking.html"}
  ],
  "db-replication": [
    {"t":"PostgreSQL docs: High Availability, Load Balancing, Replication","u":"https://www.postgresql.org/docs/current/high-availability.html"},
    {"t":"PostgreSQL docs: Log-Shipping Standby Servers","u":"https://www.postgresql.org/docs/current/warm-standby.html"}
  ],
  "db-restore-runbook": [
    {"t":"PostgreSQL docs: Continuous Archiving and PITR","u":"https://www.postgresql.org/docs/current/continuous-archiving.html"},
    {"t":"PostgreSQL docs: Backup and Restore","u":"https://www.postgresql.org/docs/current/backup.html"},
    {"t":"AWS RDS docs: Restoring to a point in time","u":"https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html"}
  ],
  "db-search-engines": [
    {"t":"Elasticsearch docs: Text analysis","u":"https://www.elastic.co/docs/manage-data/data-store/text-analysis"},
    {"t":"Elasticsearch docs: Index modules","u":"https://www.elastic.co/docs/reference/elasticsearch/index-settings/index-modules"},
    {"t":"OpenSearch docs: Index settings","u":"https://docs.opensearch.org/latest/install-and-configure/configuring-opensearch/index-settings/"}
  ],
  "db-sharding": [
    {"t":"PostgreSQL docs: Table Partitioning","u":"https://www.postgresql.org/docs/current/ddl-partitioning.html"},
    {"t":"Vitess docs: Sharding","u":"https://vitess.io/docs/reference/features/sharding/"},
    {"t":"MongoDB docs: Sharding","u":"https://www.mongodb.com/docs/manual/sharding/"}
  ],
  "db-sql-vs-nosql": [
    {"t":"Werner Vogels: Amazon's Dynamo","u":"https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html"},
    {"t":"PostgreSQL docs: JSON types","u":"https://www.postgresql.org/docs/current/datatype-json.html"},
    {"t":"AWS docs: DynamoDB core components","u":"https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.CoreComponents.html"},
    {"t":"MongoDB docs: Data modeling","u":"https://www.mongodb.com/docs/manual/data-modeling/"}
  ],
  "db-storage-engines": [
    {"t":"PostgreSQL docs: B-Tree Indexes","u":"https://www.postgresql.org/docs/current/btree.html"},
    {"t":"RocksDB wiki: Overview","u":"https://github.com/meta/rocksdb/wiki/RocksDB-Overview"}
  ],
  "db-time-series": [
    {"t":"TimescaleDB docs: Hypertables","u":"https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables"},
    {"t":"Prometheus docs: Storage","u":"https://prometheus.io/docs/prometheus/latest/storage/"},
    {"t":"InfluxDB docs: Schema design","u":"https://docs.influxdata.com/influxdb/v2/write-data/best-practices/schema-design/"}
  ],
  "db-transactions": [
    {"t":"PostgreSQL docs: Transaction Isolation","u":"https://www.postgresql.org/docs/current/transaction-iso.html"},
    {"t":"PostgreSQL docs: Explicit Locking","u":"https://www.postgresql.org/docs/current/explicit-locking.html"},
    {"t":"PostgreSQL docs: Concurrency Control","u":"https://www.postgresql.org/docs/current/mvcc.html"}
  ],
  "db-vector": [
    {"t":"pgvector README","u":"https://github.com/pgvector/pgvector"},
    {"t":"Malkov and Yashunin: HNSW (paper)","u":"https://arxiv.org/abs/1603.09320"},
    {"t":"OpenSearch docs: Vector search","u":"https://docs.opensearch.org/latest/search-plugins/vector-search/"}
  ],
  "db-wide-column-kv": [
    {"t":"AWS DynamoDB docs: Partitions and data distribution","u":"https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html"},
    {"t":"Cassandra docs: Dynamo architecture","u":"https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html"},
    {"t":"Amazon: Dynamo paper (SOSP 2007)","u":"https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf"}
  ],
  "disks-hdd-ssd-nvme": [
    {"t":"NVMe: Specifications","u":"https://nvmexpress.org/specifications/"},
    {"t":"Linux kernel docs: Multi-queue block IO","u":"https://docs.kernel.org/block/blk-mq.html"},
    {"t":"fio docs","u":"https://fio.readthedocs.io/en/latest/fio_doc.html"}
  ],
  "distributed-storage-ceph": [
    {"t":"Ceph docs: Architecture","u":"https://docs.ceph.com/en/latest/architecture/"},
    {"t":"Ceph paper: CRUSH","u":"https://ceph.com/assets/pdfs/weil-crush-sc06.pdf"},
    {"t":"RFC 7143: iSCSI","u":"https://datatracker.ietf.org/doc/html/rfc7143"}
  ],
  "docker-compose": [
    {"t":"Docker docs: Compose file reference","u":"https://docs.docker.com/reference/compose-file/"},
    {"t":"Docker docs: Compose overview","u":"https://docs.docker.com/compose/"},
    {"t":"Docker docs: Control startup order","u":"https://docs.docker.com/compose/how-tos/startup-order/"}
  ],
  "docker-images": [
    {"t":"Docker docs: Multi-stage builds","u":"https://docs.docker.com/build/building/multi-stage/"},
    {"t":"Docker docs: Dockerfile best practices","u":"https://docs.docker.com/build/building/best-practices/"},
    {"t":"Docker docs: Dockerfile reference","u":"https://docs.docker.com/reference/dockerfile/"}
  ],
  "docker-run": [
    {"t":"Docker docs: docker container run","u":"https://docs.docker.com/reference/cli/docker/container/run/"},
    {"t":"Docker docs: Volumes","u":"https://docs.docker.com/engine/storage/volumes/"},
    {"t":"Docker docs: Networking overview","u":"https://docs.docker.com/engine/network/"}
  ],
  "docker-why": [
    {"t":"Docker docs: What is a container?","u":"https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/"},
    {"t":"OCI: Runtime Spec","u":"https://github.com/opencontainers/runtime-spec/blob/main/spec.md"},
    {"t":"Docker docs: What is an image?","u":"https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/"}
  ],
  "dora-metrics": [
    {"t":"DORA: Four key metrics","u":"https://dora.dev/guides/dora-metrics/"},
    {"t":"DORA: Capabilities","u":"https://dora.dev/capabilities/"}
  ],
  "ebpf-ecosystem": [
    {"t":"Cilium docs","u":"https://docs.cilium.io/en/stable/"},
    {"t":"Falco docs","u":"https://falco.org/docs/"},
    {"t":"Tetragon docs","u":"https://tetragon.io/docs/"}
  ],
  "ebpf-fundamentals": [
    {"t":"ebpf.io: What is eBPF","u":"https://ebpf.io/what-is-ebpf/"},
    {"t":"Linux kernel docs: BPF","u":"https://docs.kernel.org/bpf/index.html"},
    {"t":"man7: bpf(2)","u":"https://man7.org/linux/man-pages/man2/bpf.2.html"}
  ],
  "faas-vs-container-serverless": [
    {"t":"AWS Lambda developer guide","u":"https://docs.aws.amazon.com/lambda/latest/dg/welcome.html"},
    {"t":"Google Cloud: What is Cloud Run","u":"https://cloud.google.com/run/docs/overview/what-is-cloud-run"},
    {"t":"Microsoft Learn: Azure Container Apps overview","u":"https://learn.microsoft.com/en-us/azure/container-apps/overview"},
    {"t":"Amazon ECS docs: AWS Fargate","u":"https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html"}
  ],
  "filesystems-compared": [
    {"t":"Linux kernel docs: ext4","u":"https://docs.kernel.org/filesystems/ext4/index.html"},
    {"t":"OpenZFS docs","u":"https://openzfs.github.io/openzfs-docs/"},
    {"t":"Linux kernel docs: XFS","u":"https://docs.kernel.org/filesystems/xfs/index.html"}
  ],
  "flow-alert-to-postmortem": [
    {"t":"Google SRE Book: Postmortem Culture","u":"https://sre.google/sre-book/postmortem-culture/"},
    {"t":"Google SRE Book: Managing Incidents","u":"https://sre.google/sre-book/managing-incidents/"},
    {"t":"Google SRE Workbook: Alerting on SLOs","u":"https://sre.google/workbook/alerting-on-slos/"}
  ],
  "flow-checkout-payment": [
    {"t":"Stripe docs: Idempotent requests","u":"https://docs.stripe.com/api/idempotent_requests"},
    {"t":"Stripe docs: Webhooks","u":"https://docs.stripe.com/webhooks"},
    {"t":"microservices.io: Saga pattern","u":"https://microservices.io/patterns/data/saga.html"}
  ],
  "flow-commit-to-prod": [
    {"t":"SLSA: Specification","u":"https://slsa.dev/spec/v1.0/"},
    {"t":"Sigstore docs: Cosign signing overview","u":"https://docs.sigstore.dev/cosign/signing/overview/"},
    {"t":"Argo CD docs: Overview","u":"https://argo-cd.readthedocs.io/en/stable/"}
  ],
  "flow-event-pipeline": [
    {"t":"Kafka docs: Introduction","u":"https://kafka.apache.org/documentation/#introduction"},
    {"t":"ClickHouse docs: Architecture overview","u":"https://clickhouse.com/docs/resources/develop-contribute/introduction/architecture"},
    {"t":"Kafka docs: Design","u":"https://kafka.apache.org/documentation/#design"}
  ],
  "flow-file-upload": [
    {"t":"AWS S3 docs: Sharing objects with presigned URLs","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html"},
    {"t":"AWS S3 docs: Uploading and copying objects using multipart upload","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html"},
    {"t":"AWS S3 docs: Event notifications","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html"}
  ],
  "flow-k8s-pod-lifecycle": [
    {"t":"Kubernetes docs: Pod Lifecycle","u":"https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"},
    {"t":"Kubernetes docs: Kubernetes Components","u":"https://kubernetes.io/docs/concepts/overview/components/"},
    {"t":"Kubernetes docs: Service","u":"https://kubernetes.io/docs/concepts/services-networking/service/"}
  ],
  "flow-llm-request": [
    {"t":"OWASP: Top 10 for LLM Applications","u":"https://owasp.org/projects/top-10-for-large-language-model-applications"},
    {"t":"Anthropic docs: Streaming Messages","u":"https://platform.claude.com/docs/en/build-with-claude/streaming"},
    {"t":"Anthropic docs: Tool use overview","u":"https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview"}
  ],
  "flow-login-sso": [
    {"t":"OpenID Connect Core 1.0","u":"https://openid.net/specs/openid-connect-core-1_0.html"},
    {"t":"RFC 7636: PKCE","u":"https://www.rfc-editor.org/rfc/rfc7636.html"},
    {"t":"W3C: Web Authentication Level 2","u":"https://www.w3.org/TR/webauthn-2/"}
  ],
  "flow-tenant-onboarding": [
    {"t":"AWS Well-Architected: SaaS Lens","u":"https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/saas-lens.html"},
    {"t":"Microsoft Learn: Multitenant SaaS architecture","u":"https://learn.microsoft.com/en-us/azure/architecture/guide/saas-multitenant-solution-architecture/"},
    {"t":"Microsoft Learn: Tenancy models for multitenant solutions","u":"https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/considerations/tenancy-models"}
  ],
  "flow-url-to-page": [
    {"t":"MDN: How the web works","u":"https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works"},
    {"t":"RFC 1034: Domain Names concepts","u":"https://www.rfc-editor.org/rfc/rfc1034.html"},
    {"t":"RFC 8446: TLS 1.3","u":"https://www.rfc-editor.org/rfc/rfc8446.html"}
  ],
  "fs-filesystems-raid": [
    {"t":"man7: filesystems(5)","u":"https://man7.org/linux/man-pages/man5/filesystems.5.html"},
    {"t":"kernel.org: ext4 admin guide","u":"https://www.kernel.org/doc/html/latest/admin-guide/ext4.html"},
    {"t":"man7: lvm(8)","u":"https://man7.org/linux/man-pages/man8/lvm.8.html"}
  ],
  "git-debugging": [
    {"t":"Git docs: git-bisect","u":"https://git-scm.com/docs/git-bisect"},
    {"t":"Git docs: git-blame","u":"https://git-scm.com/docs/git-blame"},
    {"t":"Git docs: git-worktree","u":"https://git-scm.com/docs/git-worktree"}
  ],
  "git-hosting-compare": [
    {"t":"GitHub docs: About protected branches","u":"https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches"},
    {"t":"GitLab docs: CI/CD","u":"https://docs.gitlab.com/ee/ci/"},
    {"t":"Azure DevOps docs: What is Azure Pipelines","u":"https://learn.microsoft.com/en-us/azure/devops/pipelines/get-started/what-is-azure-pipelines"}
  ],
  "git-internals": [
    {"t":"Pro Git: Git Objects","u":"https://git-scm.com/book/en/v2/Git-Internals-Git-Objects"},
    {"t":"Pro Git: Git References","u":"https://git-scm.com/book/en/v2/Git-Internals-Git-References"},
    {"t":"Git docs: gitglossary","u":"https://git-scm.com/docs/gitglossary"}
  ],
  "git-large-repos": [
    {"t":"Git docs: git-sparse-checkout","u":"https://git-scm.com/docs/git-sparse-checkout"},
    {"t":"Git docs: partial-clone","u":"https://git-scm.com/docs/partial-clone"},
    {"t":"Git docs: scalar","u":"https://git-scm.com/docs/scalar"}
  ],
  "git-repo-security": [
    {"t":"GitHub docs: About secret scanning","u":"https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning"},
    {"t":"GitHub docs: Securing your repository","u":"https://docs.github.com/en/code-security/getting-started/securing-your-repository"},
    {"t":"Pro Git: Signing Your Work","u":"https://git-scm.com/book/en/v2/Git-Tools-Signing-Your-Work"}
  ],
  "git-undo-rescue": [
    {"t":"Pro Git: Reset Demystified","u":"https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified"},
    {"t":"Git docs: git-reflog","u":"https://git-scm.com/docs/git-reflog"},
    {"t":"GitHub docs: Removing sensitive data","u":"https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository"}
  ],
  "git-workflow": [
    {"t":"Pro Git: Basic Branching and Merging","u":"https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging"},
    {"t":"Pro Git: Rebasing","u":"https://git-scm.com/book/en/v2/Git-Branching-Rebasing"},
    {"t":"Git docs: git-rebase","u":"https://git-scm.com/docs/git-rebase"}
  ],
  "go-concurrency": [
    {"t":"Effective Go: Concurrency","u":"https://go.dev/doc/effective_go#concurrency"},
    {"t":"Go blog: Pipelines and cancellation","u":"https://go.dev/blog/pipelines"},
    {"t":"Go: context package","u":"https://pkg.go.dev/context"},
    {"t":"Go: The Go Memory Model","u":"https://go.dev/ref/mem"}
  ],
  "go-platform-toolbox": [
    {"t":"client-go package docs","u":"https://pkg.go.dev/k8s.io/client-go"},
    {"t":"controller-runtime package docs","u":"https://pkg.go.dev/sigs.k8s.io/controller-runtime"},
    {"t":"The Kubebuilder Book","u":"https://book.kubebuilder.io/"},
    {"t":"Cobra docs","u":"https://cobra.dev/"}
  ],
  "http-status-errors": [
    {"t":"RFC 9110: HTTP Semantics","u":"https://www.rfc-editor.org/rfc/rfc9110"},
    {"t":"MDN: HTTP response status codes","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Status"},
    {"t":"NGINX docs: ngx_http_proxy_module","u":"https://nginx.org/en/docs/http/ngx_http_proxy_module.html"}
  ],
  "iac-landscape": [
    {"t":"Terraform docs: Introduction","u":"https://developer.hashicorp.com/terraform/intro"},
    {"t":"OpenTofu docs","u":"https://opentofu.org/docs/"},
    {"t":"Pulumi docs: Concepts","u":"https://www.pulumi.com/docs/iac/concepts/"}
  ],
  "iac-side-by-side": [
    {"t":"Terraform docs","u":"https://developer.hashicorp.com/terraform/docs"},
    {"t":"Microsoft Learn: What is Bicep","u":"https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/overview"},
    {"t":"Pulumi docs: concepts","u":"https://www.pulumi.com/docs/iac/concepts/"},
    {"t":"AWS CDK developer guide","u":"https://docs.aws.amazon.com/cdk/v2/guide/home.html"}
  ],
  "infra-data-structures": [
    {"t":"Redis docs: Bloom filter","u":"https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/"},
    {"t":"RocksDB wiki: Overview","u":"https://github.com/facebook/rocksdb/wiki/RocksDB-Overview"},
    {"t":"PostgreSQL docs: B-Tree Indexes","u":"https://www.postgresql.org/docs/current/btree.html"}
  ],
  "iot-fleets-ota": [
    {"t":"AWS IoT Core docs: Device Shadow service","u":"https://docs.aws.amazon.com/iot/latest/developerguide/iot-device-shadows.html"},
    {"t":"OASIS: MQTT 5.0 specification","u":"https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html"},
    {"t":"AWS IoT Core docs: Jobs","u":"https://docs.aws.amazon.com/iot/latest/developerguide/iot-jobs.html"},
    {"t":"The Update Framework (TUF) specification","u":"https://theupdateframework.github.io/specification/latest/"}
  ],
  "istio-in-production": [
    {"t":"Istio docs: Traffic Management","u":"https://istio.io/latest/docs/concepts/traffic-management/"},
    {"t":"Istio docs: Security (mTLS)","u":"https://istio.io/latest/docs/concepts/security/"},
    {"t":"Istio docs: Debugging Envoy and Istiod","u":"https://istio.io/latest/docs/ops/diagnostic-tools/proxy-cmd/"}
  ],
  "jvm-dotnet-go-web": [
    {"t":"Spring Boot docs: Actuator","u":"https://docs.spring.io/spring-boot/reference/actuator/index.html"},
    {"t":"Microsoft docs: Kestrel web server","u":"https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel"},
    {"t":"Go docs: net/http","u":"https://pkg.go.dev/net/http"}
  ],
  "k8s-architecture": [
    {"t":"Kubernetes docs: Cluster Architecture","u":"https://kubernetes.io/docs/concepts/architecture/"},
    {"t":"Kubernetes docs: Kubernetes Components","u":"https://kubernetes.io/docs/concepts/overview/components/"},
    {"t":"etcd docs: Why etcd","u":"https://etcd.io/docs/latest/learning/why/"}
  ],
  "k8s-argo-rollouts": [
    {"t":"Argo Rollouts docs","u":"https://argo-rollouts.readthedocs.io/en/stable/"},
    {"t":"Argo Rollouts docs: Canary","u":"https://argo-rollouts.readthedocs.io/en/stable/features/canary/"},
    {"t":"Argo Rollouts docs: Analysis","u":"https://argo-rollouts.readthedocs.io/en/stable/features/analysis/"}
  ],
  "k8s-argocd": [
    {"t":"Argo CD docs: Sync Options","u":"https://argo-cd.readthedocs.io/en/stable/user-guide/sync-options/"},
    {"t":"Argo CD docs: ApplicationSet","u":"https://argo-cd.readthedocs.io/en/stable/operator-manual/applicationset/"},
    {"t":"Argo CD docs: Declarative Setup","u":"https://argo-cd.readthedocs.io/en/stable/operator-manual/declarative-setup/"}
  ],
  "k8s-autoscaling": [
    {"t":"Kubernetes docs: Horizontal Pod Autoscaling","u":"https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/"},
    {"t":"Karpenter docs","u":"https://karpenter.sh/docs/"},
    {"t":"KEDA docs","u":"https://keda.sh/docs/"}
  ],
  "k8s-cluster-lifecycle-kubeadm": [
    {"t":"Kubernetes docs: Upgrading kubeadm clusters","u":"https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/"},
    {"t":"Kubernetes docs: Certificate Management with kubeadm","u":"https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/"},
    {"t":"Kubernetes docs: Operating etcd clusters for Kubernetes","u":"https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/"}
  ],
  "k8s-cluster-observability": [
    {"t":"Prometheus docs: Alerting rules","u":"https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/"},
    {"t":"Kubernetes docs: Metrics for system components","u":"https://kubernetes.io/docs/concepts/cluster-administration/system-metrics/"},
    {"t":"Kubernetes docs: Logging Architecture","u":"https://kubernetes.io/docs/concepts/cluster-administration/logging/"},
    {"t":"kube-state-metrics docs","u":"https://github.com/kubernetes/kube-state-metrics/tree/main/docs"}
  ],
  "k8s-config": [
    {"t":"Kubernetes docs: ConfigMaps","u":"https://kubernetes.io/docs/concepts/configuration/configmap/"},
    {"t":"Kubernetes docs: Secrets","u":"https://kubernetes.io/docs/concepts/configuration/secret/"},
    {"t":"Kubernetes docs: Encrypting Secret Data at Rest","u":"https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/"}
  ],
  "k8s-controller-hard-cases": [
    {"t":"Kubernetes docs: Controllers","u":"https://kubernetes.io/docs/concepts/architecture/controller/"},
    {"t":"Kubernetes docs: Finalizers","u":"https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/"},
    {"t":"Kopf docs: Handlers","u":"https://docs.kopf.dev/en/stable/handlers/"},
    {"t":"Kubernetes docs: Versions in CustomResourceDefinitions","u":"https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/"}
  ],
  "k8s-node-pools": [
    {"t":"AKS docs: Create node pools","u":"https://learn.microsoft.com/en-us/azure/aks/create-node-pools"},
    {"t":"AKS docs: Use system node pools","u":"https://learn.microsoft.com/en-us/azure/aks/use-system-pools"},
    {"t":"EKS docs: Managed node groups","u":"https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html"},
    {"t":"Karpenter docs: NodePools","u":"https://karpenter.sh/docs/concepts/nodepools/"}
  ],
  "k8s-cluster-rightsizing": [
    {"t":"Kubernetes docs: Reserve Compute Resources for System Daemons","u":"https://kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/"},
    {"t":"GKE docs: Plan node sizes","u":"https://docs.cloud.google.com/kubernetes-engine/docs/concepts/plan-node-sizes"},
    {"t":"Karpenter docs: Disruption","u":"https://karpenter.sh/docs/concepts/disruption/"},
    {"t":"Kubernetes docs: Resize CPU and Memory Resources assigned to Containers","u":"https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/"}
  ],
  "cloud-quota-capacity": [
    {"t":"Azure docs: vCPU quotas","u":"https://learn.microsoft.com/en-us/azure/virtual-machines/quotas"},
    {"t":"Azure docs: On-demand capacity reservation","u":"https://learn.microsoft.com/en-us/azure/virtual-machines/capacity-reservation-overview"},
    {"t":"AWS docs: On-Demand Capacity Reservations","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-capacity-reservations.html"},
    {"t":"Google Cloud docs: Reservations overview","u":"https://docs.cloud.google.com/compute/docs/instances/reservations-overview"}
  ],
  "k8s-pod-capacity": [
    {"t":"Kubernetes docs: Horizontal Pod Autoscaling","u":"https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/"},
    {"t":"Artillery docs: Test script reference","u":"https://www.artillery.io/docs/reference/test-script"},
    {"t":"Grafana k6 docs: Open and closed models","u":"https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/"}
  ],
  "k8s-rightsizing-tools": [
    {"t":"Kubernetes autoscaler: VPA components","u":"https://github.com/kubernetes/autoscaler/blob/master/vertical-pod-autoscaler/docs/components.md"},
    {"t":"Kubernetes autoscaler: VPA flags","u":"https://github.com/kubernetes/autoscaler/blob/master/vertical-pod-autoscaler/docs/flags.md"},
    {"t":"Kubernetes docs: Dynamic Admission Control","u":"https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/"}
  ],
  "net-service-vs-private-endpoint": [
    {"t":"Azure docs: Virtual network service endpoints","u":"https://learn.microsoft.com/en-us/azure/virtual-network/virtual-network-service-endpoints-overview"},
    {"t":"Azure docs: What is a private endpoint?","u":"https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-overview"},
    {"t":"AWS docs: Gateway endpoints","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html"},
    {"t":"Google Cloud docs: Private Service Connect","u":"https://docs.cloud.google.com/vpc/docs/private-service-connect"}
  ],
  "k8s-pdb": [
    {"t":"Kubernetes docs: Disruptions","u":"https://kubernetes.io/docs/concepts/workloads/pods/disruptions/"},
    {"t":"Kubernetes docs: Specifying a Disruption Budget","u":"https://kubernetes.io/docs/tasks/run-application/configure-pdb/"},
    {"t":"Kubernetes docs: API-initiated Eviction","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/"}
  ],
  "obs-telemetry-paths": [
    {"t":"OpenTelemetry docs: Collector deployment","u":"https://opentelemetry.io/docs/collector/deployment/"},
    {"t":"OpenTelemetry docs: Resiliency","u":"https://opentelemetry.io/docs/collector/resiliency/"},
    {"t":"Kubernetes docs: Logging Architecture","u":"https://kubernetes.io/docs/concepts/cluster-administration/logging/"}
  ],
  "sec-captcha-not-a-robot": [
    {"t":"Cloudflare Turnstile docs: Server-side validation","u":"https://developers.cloudflare.com/turnstile/get-started/server-side-validation/"},
    {"t":"Google reCAPTCHA docs: v3","u":"https://developers.google.com/recaptcha/docs/v3"},
    {"t":"W3C: Inaccessibility of CAPTCHA","u":"https://www.w3.org/TR/turingtest/"}
  ],
  "sec-bot-management": [
    {"t":"RFC 9309: Robots Exclusion Protocol","u":"https://www.rfc-editor.org/rfc/rfc9309.html"},
    {"t":"Cloudflare docs: Web Bot Auth","u":"https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/"},
    {"t":"AWS WAF docs: Bot Control rule group","u":"https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-bot.html"},
    {"t":"Google docs: Verify Google's crawlers","u":"https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot"}
  ],
  "ai-how-models-learn": [
    {"t":"Google: Machine Learning Crash Course","u":"https://developers.google.com/machine-learning/crash-course"},
    {"t":"scikit-learn docs: Cross-validation","u":"https://scikit-learn.org/stable/modules/cross_validation.html"},
    {"t":"scikit-learn docs: Common pitfalls","u":"https://scikit-learn.org/stable/common_pitfalls.html"}
  ],
  "ai-transformer-inside": [
    {"t":"Vaswani et al.: Attention Is All You Need","u":"https://arxiv.org/abs/1706.03762"},
    {"t":"Su et al.: RoFormer, rotary position embedding","u":"https://arxiv.org/abs/2104.09864"},
    {"t":"Fedus et al.: Switch Transformers (Mixture of Experts)","u":"https://arxiv.org/abs/2101.03961"}
  ],
  "ai-llm-in-the-company": [
    {"t":"vLLM docs: OpenAI-compatible server","u":"https://docs.vllm.ai/en/latest/serving/openai_compatible_server/"},
    {"t":"LiteLLM docs: Virtual keys","u":"https://docs.litellm.ai/docs/proxy/virtual_keys"},
    {"t":"Open WebUI docs: License","u":"https://docs.openwebui.com/license"}
  ],
  "ai-mcp-across-the-org": [
    {"t":"MCP specification 2026-07-28: Key changes","u":"https://modelcontextprotocol.io/specification/2026-07-28/changelog"},
    {"t":"MCP docs: Enterprise-Managed Authorization","u":"https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization"},
    {"t":"MCP docs: The MCP Registry","u":"https://modelcontextprotocol.io/registry/about"}
  ],
  "obs-victoriametrics-run": [
    {"t":"VictoriaMetrics docs: Single-node version","u":"https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/"},
    {"t":"VictoriaMetrics docs: Cluster version","u":"https://docs.victoriametrics.com/victoriametrics/cluster-victoriametrics/"},
    {"t":"VictoriaMetrics docs: vmagent","u":"https://docs.victoriametrics.com/victoriametrics/vmagent/"},
    {"t":"VictoriaMetrics docs: vmbackup","u":"https://docs.victoriametrics.com/victoriametrics/vmbackup/"}
  ],
  "ai-choosing-a-model": [
    {"t":"Wei et al.: Chain-of-Thought Prompting","u":"https://arxiv.org/abs/2201.11903"},
    {"t":"Chen et al.: FrugalGPT (model cascades)","u":"https://arxiv.org/abs/2305.05176"},
    {"t":"promptfoo docs: Getting started","u":"https://www.promptfoo.dev/docs/getting-started/"}
  ],
  "ai-images-voice-multimodal": [
    {"t":"Dosovitskiy et al.: An Image is Worth 16x16 Words","u":"https://arxiv.org/abs/2010.11929"},
    {"t":"Rombach et al.: Latent Diffusion Models","u":"https://arxiv.org/abs/2112.10752"},
    {"t":"OpenAI Whisper","u":"https://github.com/openai/whisper"},
    {"t":"C2PA specification","u":"https://spec.c2pa.org/"}
  ],
  "ai-image-detection": [
    {"t":"TensorFlow tutorial: Transfer learning and fine-tuning","u":"https://www.tensorflow.org/tutorials/images/transfer_learning"},
    {"t":"Ultralytics docs: Object detection","u":"https://docs.ultralytics.com/tasks/detect/"},
    {"t":"ONNX Runtime docs","u":"https://onnxruntime.ai/docs/"}
  ],
  "ai-ocr-documents": [
    {"t":"Tesseract docs: Improving the quality of the output","u":"https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html"},
    {"t":"Amazon Textract docs","u":"https://docs.aws.amazon.com/textract/latest/dg/what-is.html"},
    {"t":"Azure Document Intelligence docs","u":"https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/overview"}
  ],
  "nfc-how-it-works": [
    {"t":"Android docs: Near field communication overview","u":"https://developer.android.com/develop/connectivity/nfc"},
    {"t":"Android docs: Host-based card emulation","u":"https://developer.android.com/develop/connectivity/nfc/hce"},
    {"t":"NFC Forum: NFC technology","u":"https://nfc-forum.org/learn/nfc-technology/"},
    {"t":"MDN: Web NFC API","u":"https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API"}
  ],
  "push-notifications-deep": [
    {"t":"Firebase docs: Manage registration tokens","u":"https://firebase.google.com/docs/cloud-messaging/manage-tokens"},
    {"t":"Apple docs: Sending notification requests to APNs","u":"https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns"},
    {"t":"RFC 8030: HTTP Web Push","u":"https://www.rfc-editor.org/rfc/rfc8030.html"},
    {"t":"MDN: Push API","u":"https://developer.mozilla.org/en-US/docs/Web/API/Push_API"}
  ],
  "k8s-cost": [
    {"t":"OpenCost docs","u":"https://opencost.io/docs/"},
    {"t":"FinOps Foundation: Framework","u":"https://www.finops.org/framework/"},
    {"t":"Kubernetes docs: Resource Management for Pods and Containers","u":"https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/"}
  ],
  "k8s-day2-upgrades": [
    {"t":"Kubernetes docs: Version Skew Policy","u":"https://kubernetes.io/releases/version-skew-policy/"},
    {"t":"Kubernetes docs: Disruptions (PDB)","u":"https://kubernetes.io/docs/concepts/workloads/pods/disruptions/"},
    {"t":"Kubernetes docs: Operating etcd clusters","u":"https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/"},
    {"t":"Velero docs","u":"https://velero.io/docs/"}
  ],
  "k8s-debugging": [
    {"t":"Kubernetes docs: Debug Running Pods","u":"https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/"},
    {"t":"Kubernetes docs: Debug Pods","u":"https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/"},
    {"t":"Kubernetes docs: Debug Services","u":"https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/"}
  ],
  "k8s-deployments": [
    {"t":"Kubernetes docs: Deployments","u":"https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"},
    {"t":"Kubernetes docs: ReplicaSet","u":"https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/"},
    {"t":"Kubernetes docs: Performing a Rolling Update","u":"https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/"}
  ],
  "k8s-etcd-apf": [
    {"t":"Kubernetes docs: API Priority and Fairness","u":"https://kubernetes.io/docs/concepts/cluster-administration/flow-control/"},
    {"t":"etcd docs: Maintenance","u":"https://etcd.io/docs/v3.5/op-guide/maintenance/"},
    {"t":"Kubernetes docs: Operating etcd clusters","u":"https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/"}
  ],
  "k8s-events-audit": [
    {"t":"Kubernetes docs: Auditing","u":"https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/"},
    {"t":"Kubernetes API: Event v1","u":"https://kubernetes.io/docs/reference/kubernetes-api/core/event-v1/"},
    {"t":"Kubernetes docs: Audit Policy API","u":"https://kubernetes.io/docs/reference/config-api/apiserver-audit.v1/"}
  ],
  "k8s-fleet-upgrades": [
    {"t":"Kubernetes docs: Version skew policy","u":"https://kubernetes.io/releases/version-skew-policy/"},
    {"t":"Kubernetes docs: Upgrading kubeadm clusters","u":"https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/"},
    {"t":"Kubernetes docs: Deprecated API Migration Guide","u":"https://kubernetes.io/docs/reference/using-api/deprecation-guide/"}
  ],
  "k8s-gitops-at-scale": [
    {"t":"Argo CD docs: ApplicationSet","u":"https://argo-cd.readthedocs.io/en/stable/operator-manual/applicationset/"},
    {"t":"OpenGitOps principles","u":"https://opengitops.dev/"},
    {"t":"Argo CD docs: Cluster bootstrapping","u":"https://argo-cd.readthedocs.io/en/stable/operator-manual/cluster-bootstrapping/"}
  ],
  "k8s-gpu-inference": [
    {"t":"Kubernetes docs: Schedule GPUs","u":"https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/"},
    {"t":"NVIDIA GPU Operator docs","u":"https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/index.html"},
    {"t":"vLLM docs","u":"https://docs.vllm.ai/en/latest/"},
    {"t":"NVIDIA: MIG user guide","u":"https://docs.nvidia.com/datacenter/tesla/mig-user-guide/index.html"}
  ],
  "k8s-helm-deep": [
    {"t":"Helm docs: Chart Template Guide","u":"https://helm.sh/docs/chart_template_guide/"},
    {"t":"Helm docs: Chart Best Practices","u":"https://helm.sh/docs/chart_best_practices/"},
    {"t":"Helm docs: helm template","u":"https://helm.sh/docs/helm/helm_template/"}
  ],
  "k8s-helm-gitops": [
    {"t":"Helm docs","u":"https://helm.sh/docs/"},
    {"t":"Kustomize docs","u":"https://kubectl.docs.kubernetes.io/references/kustomize/"},
    {"t":"Argo CD docs","u":"https://argo-cd.readthedocs.io/en/stable/"},
    {"t":"OpenGitOps: Principles","u":"https://opengitops.dev/"}
  ],
  "k8s-hpa-deep": [
    {"t":"Kubernetes docs: Horizontal Pod Autoscaling","u":"https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/"},
    {"t":"Kubernetes docs: HPA Walkthrough","u":"https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale-walkthrough/"},
    {"t":"Kubernetes docs: Resize CPU and Memory Resources assigned to Container","u":"https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/"},
    {"t":"Kubernetes autoscaler: Vertical Pod Autoscaler","u":"https://github.com/kubernetes/autoscaler/tree/master/vertical-pod-autoscaler"}
  ],
  "k8s-ingress-certs-dns": [
    {"t":"Kubernetes docs: Gateway API","u":"https://kubernetes.io/docs/concepts/services-networking/gateway/"},
    {"t":"cert-manager docs","u":"https://cert-manager.io/docs/"},
    {"t":"ExternalDNS docs","u":"https://kubernetes-sigs.github.io/external-dns/latest/"},
    {"t":"Gateway API docs","u":"https://gateway-api.sigs.k8s.io/"}
  ],
  "k8s-jobs-cronjobs": [
    {"t":"Kubernetes docs: Jobs","u":"https://kubernetes.io/docs/concepts/workloads/controllers/job/"},
    {"t":"Kubernetes docs: CronJob","u":"https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/"},
    {"t":"Kubernetes docs: Pod Failure Policy for Jobs","u":"https://kubernetes.io/docs/tasks/job/pod-failure-policy/"}
  ],
  "k8s-keda": [
    {"t":"KEDA docs: Concepts","u":"https://keda.sh/docs/latest/concepts/"},
    {"t":"KEDA docs: ScaledObject spec","u":"https://keda.sh/docs/latest/reference/scaledobject-spec/"},
    {"t":"KEDA docs: Scalers","u":"https://keda.sh/docs/latest/scalers/"}
  ],
  "k8s-kubectl-power-tips": [
    {"t":"Kubernetes docs: kubectl Quick Reference","u":"https://kubernetes.io/docs/reference/kubectl/quick-reference/"},
    {"t":"Kubernetes docs: JSONPath Support","u":"https://kubernetes.io/docs/reference/kubectl/jsonpath/"},
    {"t":"Kubernetes docs: Debug Running Pods","u":"https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/"}
  ],
  "k8s-multi-cluster": [
    {"t":"Istio docs: Deployment models (multicluster)","u":"https://istio.io/latest/docs/ops/deployment/deployment-models/"},
    {"t":"Cilium docs: Cluster Mesh","u":"https://docs.cilium.io/en/stable/network/clustermesh/clustermesh/"},
    {"t":"Kubernetes docs: Service","u":"https://kubernetes.io/docs/concepts/services-networking/service/"}
  ],
  "k8s-namespaces-rbac": [
    {"t":"Kubernetes docs: Using RBAC Authorization","u":"https://kubernetes.io/docs/reference/access-authn-authz/rbac/"},
    {"t":"Kubernetes docs: Network Policies","u":"https://kubernetes.io/docs/concepts/services-networking/network-policies/"},
    {"t":"Kubernetes docs: Pod Security Standards","u":"https://kubernetes.io/docs/concepts/security/pod-security-standards/"}
  ],
  "k8s-networking-cni": [
    {"t":"Kubernetes docs: Cluster Networking","u":"https://kubernetes.io/docs/concepts/cluster-administration/networking/"},
    {"t":"Kubernetes docs: Network Plugins","u":"https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/"},
    {"t":"CNI: Specification","u":"https://github.com/containernetworking/cni/blob/main/SPEC.md"}
  ],
  "k8s-node-autoprovisioning": [
    {"t":"Karpenter docs: NodePools","u":"https://karpenter.sh/docs/concepts/nodepools/"},
    {"t":"Kubernetes docs: Node Autoscaling","u":"https://kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/"},
    {"t":"GKE docs: Autopilot overview","u":"https://cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview"},
    {"t":"AKS docs: Node auto provisioning","u":"https://learn.microsoft.com/en-us/azure/aks/node-autoprovision"}
  ],
  "k8s-operators-crds": [
    {"t":"Kubernetes docs: Operator pattern","u":"https://kubernetes.io/docs/concepts/extend-kubernetes/operator/"},
    {"t":"Kubernetes docs: Custom Resources","u":"https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/"},
    {"t":"The Kubebuilder Book","u":"https://book.kubebuilder.io/"}
  ],
  "k8s-pods": [
    {"t":"Kubernetes docs: Pods","u":"https://kubernetes.io/docs/concepts/workloads/pods/"},
    {"t":"Kubernetes docs: Pod Lifecycle","u":"https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"},
    {"t":"Kubernetes docs: Init Containers","u":"https://kubernetes.io/docs/concepts/workloads/pods/init-containers/"}
  ],
  "k8s-probes": [
    {"t":"Kubernetes docs: Liveness, Readiness and Startup Probes","u":"https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/"},
    {"t":"Kubernetes docs: Configure Probes","u":"https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/"},
    {"t":"Kubernetes docs: Container Lifecycle Hooks","u":"https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/"}
  ],
  "k8s-resources": [
    {"t":"Kubernetes docs: Resource Management for Pods and Containers","u":"https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/"},
    {"t":"Kubernetes docs: Pod Quality of Service Classes","u":"https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/"},
    {"t":"Kubernetes docs: Node-pressure Eviction","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/"}
  ],
  "k8s-scheduling": [
    {"t":"Kubernetes docs: Kubernetes Scheduler","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/"},
    {"t":"Kubernetes docs: Assigning Pods to Nodes","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/"},
    {"t":"Kubernetes docs: Taints and Tolerations","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/"}
  ],
  "k8s-security-policy": [
    {"t":"Kubernetes docs: Security Checklist","u":"https://kubernetes.io/docs/concepts/security/security-checklist/"},
    {"t":"Kubernetes docs: Validating Admission Policy","u":"https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/"},
    {"t":"Kyverno docs","u":"https://kyverno.io/docs/"},
    {"t":"OPA Gatekeeper docs","u":"https://open-policy-agent.github.io/gatekeeper/website/docs/"}
  ],
  "k8s-services": [
    {"t":"Kubernetes docs: Service","u":"https://kubernetes.io/docs/concepts/services-networking/service/"},
    {"t":"Kubernetes docs: DNS for Services and Pods","u":"https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/"},
    {"t":"Kubernetes docs: Ingress","u":"https://kubernetes.io/docs/concepts/services-networking/ingress/"}
  ],
  "k8s-storage": [
    {"t":"Kubernetes docs: Persistent Volumes","u":"https://kubernetes.io/docs/concepts/storage/persistent-volumes/"},
    {"t":"Kubernetes docs: StatefulSets","u":"https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/"},
    {"t":"Kubernetes docs: Storage Classes","u":"https://kubernetes.io/docs/concepts/storage/storage-classes/"}
  ],
  "k8s-troubleshooting-playbook": [
    {"t":"Kubernetes docs: Troubleshooting Applications","u":"https://kubernetes.io/docs/tasks/debug/debug-application/"},
    {"t":"Kubernetes docs: Troubleshooting Clusters","u":"https://kubernetes.io/docs/tasks/debug/debug-cluster/"},
    {"t":"Kubernetes docs: Ephemeral Containers","u":"https://kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/"}
  ],
  "latency-numbers": [
    {"t":"Google SRE book: Embracing Risk","u":"https://sre.google/sre-book/embracing-risk/"},
    {"t":"Jeff Dean: Numbers Everyone Should Know (talk)","u":"https://static.googleusercontent.com/media/research.google.com/en//people/jeff/stanford-295-talk.pdf"},
    {"t":"Colin Scott: Latency numbers over time","u":"https://colin-scott.github.io/personal_website/research/interactive_latency.html"}
  ],
  "linking-binaries": [
    {"t":"man7: ld.so(8)","u":"https://man7.org/linux/man-pages/man8/ld.so.8.html"},
    {"t":"man7: ldd(1)","u":"https://man7.org/linux/man-pages/man1/ldd.1.html"},
    {"t":"man7: elf(5)","u":"https://man7.org/linux/man-pages/man5/elf.5.html"}
  ],
  "linux-bash-scripting": [
    {"t":"GNU Bash manual","u":"https://www.gnu.org/software/bash/manual/bash.html"},
    {"t":"Bash manual: The Set Builtin","u":"https://www.gnu.org/software/bash/manual/html_node/The-Set-Builtin.html"},
    {"t":"Bash manual: Shell Expansions","u":"https://www.gnu.org/software/bash/manual/html_node/Shell-Expansions.html"}
  ],
  "linux-boot-rescue": [
    {"t":"man7: bootup(7)","u":"https://man7.org/linux/man-pages/man7/bootup.7.html"},
    {"t":"man7: dracut(8)","u":"https://man7.org/linux/man-pages/man8/dracut.8.html"}
  ],
  "linux-cgroups-v2": [
    {"t":"Linux kernel docs: Control Group v2","u":"https://docs.kernel.org/admin-guide/cgroup-v2.html"},
    {"t":"man7: cgroups(7)","u":"https://man7.org/linux/man-pages/man7/cgroups.7.html"},
    {"t":"Kubernetes docs: About cgroup v2","u":"https://kubernetes.io/docs/concepts/architecture/cgroups/"}
  ],
  "linux-crash-debugging": [
    {"t":"core(5) - Linux manual page","u":"https://man7.org/linux/man-pages/man5/core.5.html"},
    {"t":"coredumpctl(1) - Linux manual page","u":"https://man7.org/linux/man-pages/man1/coredumpctl.1.html"},
    {"t":"Linux kernel docs: Documentation for Kdump","u":"https://docs.kernel.org/admin-guide/kdump/kdump.html"}
  ],
  "linux-disks-storage": [
    {"t":"man7: df(1)","u":"https://man7.org/linux/man-pages/man1/df.1.html"},
    {"t":"man7: mount(8)","u":"https://man7.org/linux/man-pages/man8/mount.8.html"},
    {"t":"man7: lsblk(8)","u":"https://man7.org/linux/man-pages/man8/lsblk.8.html"},
    {"t":"man7: inode(7)","u":"https://man7.org/linux/man-pages/man7/inode.7.html"}
  ],
  "linux-epoll-iouring": [
    {"t":"man7: epoll(7)","u":"https://man7.org/linux/man-pages/man7/epoll.7.html"},
    {"t":"man7: io_uring(7)","u":"https://man7.org/linux/man-pages/man7/io_uring.7.html"},
    {"t":"FreeBSD man pages: kqueue(2)","u":"https://man.freebsd.org/cgi/man.cgi?query=kqueue&sektion=2"},
    {"t":"Kegel: The C10K problem","u":"https://www.kegel.com/c10k.html"}
  ],
  "linux-files-navigation": [
    {"t":"man7: hier(7)","u":"https://man7.org/linux/man-pages/man7/hier.7.html"},
    {"t":"Linux Foundation: FHS 3.0","u":"https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html"},
    {"t":"GNU Coreutils manual","u":"https://www.gnu.org/software/coreutils/manual/coreutils.html"}
  ],
  "linux-hardening": [
    {"t":"man7: sshd_config(5)","u":"https://man7.org/linux/man-pages/man5/sshd_config.5.html"},
    {"t":"man7: auditd(8)","u":"https://man7.org/linux/man-pages/man8/auditd.8.html"}
  ],
  "linux-kernel-tuning": [
    {"t":"kernel.org: sysctl/vm","u":"https://www.kernel.org/doc/html/latest/admin-guide/sysctl/vm.html"},
    {"t":"man7: getrlimit(2)","u":"https://man7.org/linux/man-pages/man2/getrlimit.2.html"},
    {"t":"kernel.org: Transparent Hugepage Support","u":"https://www.kernel.org/doc/html/latest/admin-guide/mm/transhuge.html"}
  ],
  "linux-memory-leaks": [
    {"t":"man7: proc(5)","u":"https://man7.org/linux/man-pages/man5/proc.5.html"},
    {"t":"Valgrind: Memcheck manual","u":"https://valgrind.org/docs/manual/mc-manual.html"},
    {"t":"Linux kernel docs: Memory cgroup","u":"https://docs.kernel.org/admin-guide/cgroup-v1/memory.html"}
  ],
  "linux-namespaces-hands-on": [
    {"t":"man7: namespaces(7)","u":"https://man7.org/linux/man-pages/man7/namespaces.7.html"},
    {"t":"man7: unshare(1)","u":"https://man7.org/linux/man-pages/man1/unshare.1.html"},
    {"t":"man7: cgroups(7)","u":"https://man7.org/linux/man-pages/man7/cgroups.7.html"},
    {"t":"man7: nsenter(1)","u":"https://man7.org/linux/man-pages/man1/nsenter.1.html"}
  ],
  "linux-networking-commands": [
    {"t":"man7: ip(8)","u":"https://man7.org/linux/man-pages/man8/ip.8.html"},
    {"t":"man7: ss(8)","u":"https://man7.org/linux/man-pages/man8/ss.8.html"},
    {"t":"curl: man page","u":"https://curl.se/docs/manpage.html"},
    {"t":"tcpdump: man page","u":"https://www.tcpdump.org/manpages/tcpdump.1.html"}
  ],
  "linux-patching-packages": [
    {"t":"Debian manpages: apt_preferences(5)","u":"https://manpages.debian.org/bookworm/apt/apt_preferences.5.en.html"},
    {"t":"kured docs: Configuration","u":"https://kured.dev/docs/configuration/"},
    {"t":"AWS Systems Manager: Patch Manager","u":"https://docs.aws.amazon.com/systems-manager/latest/userguide/patch-manager.html"}
  ],
  "linux-perf-tracing": [
    {"t":"man7: perf(1)","u":"https://www.man7.org/linux/man-pages/man1/perf.1.html"},
    {"t":"bpftrace: Reference guide","u":"https://github.com/bpftrace/bpftrace/blob/master/docs/reference_guide.md"},
    {"t":"BCC: Tutorial","u":"https://github.com/iovisor/bcc/blob/master/docs/tutorial.md"}
  ],
  "linux-performance-60s": [
    {"t":"man7: iostat(1)","u":"https://man7.org/linux/man-pages/man1/iostat.1.html"},
    {"t":"man7: vmstat(8)","u":"https://man7.org/linux/man-pages/man8/vmstat.8.html"},
    {"t":"Linux kernel docs: Pressure Stall Information","u":"https://docs.kernel.org/accounting/psi.html"}
  ],
  "linux-permissions-users": [
    {"t":"man7: chmod(1)","u":"https://man7.org/linux/man-pages/man1/chmod.1.html"},
    {"t":"sudo: sudoers manual","u":"https://www.sudo.ws/docs/man/sudoers.man/"},
    {"t":"man7: path_resolution(7)","u":"https://man7.org/linux/man-pages/man7/path_resolution.7.html"}
  ],
  "linux-processes": [
    {"t":"man7: ps(1)","u":"https://man7.org/linux/man-pages/man1/ps.1.html"},
    {"t":"man7: signal(7)","u":"https://man7.org/linux/man-pages/man7/signal.7.html"},
    {"t":"man7: strace(1)","u":"https://man7.org/linux/man-pages/man1/strace.1.html"}
  ],
  "linux-ssh-remote": [
    {"t":"OpenBSD: ssh_config(5)","u":"https://man.openbsd.org/ssh_config"},
    {"t":"OpenBSD: ssh(1)","u":"https://man.openbsd.org/ssh"},
    {"t":"rsync: man page","u":"https://download.samba.org/pub/rsync/rsync.1"},
    {"t":"tmux wiki","u":"https://github.com/tmux/tmux/wiki"}
  ],
  "linux-systemd-logs": [
    {"t":"man7: systemd.service(5)","u":"https://man7.org/linux/man-pages/man5/systemd.service.5.html"},
    {"t":"man7: journalctl(1)","u":"https://man7.org/linux/man-pages/man1/journalctl.1.html"},
    {"t":"man7: crontab(5)","u":"https://man7.org/linux/man-pages/man5/crontab.5.html"}
  ],
  "linux-text-processing": [
    {"t":"GNU grep manual","u":"https://www.gnu.org/software/grep/manual/grep.html"},
    {"t":"GNU awk manual","u":"https://www.gnu.org/software/gawk/manual/gawk.html"},
    {"t":"jq manual","u":"https://jqlang.org/manual/"},
    {"t":"GNU sed manual","u":"https://www.gnu.org/software/sed/manual/sed.html"}
  ],
  "linux-toolkit": [
    {"t":"man7: top(1)","u":"https://man7.org/linux/man-pages/man1/top.1.html"},
    {"t":"man7: proc(5)","u":"https://man7.org/linux/man-pages/man5/proc.5.html"},
    {"t":"man7: vmstat(8)","u":"https://man7.org/linux/man-pages/man8/vmstat.8.html"}
  ],
  "memory": [
    {"t":"Linux kernel docs: Concepts overview (memory management)","u":"https://docs.kernel.org/admin-guide/mm/concepts.html"},
    {"t":"Linux kernel docs: vm sysctl (overcommit, OOM)","u":"https://docs.kernel.org/admin-guide/sysctl/vm.html"},
    {"t":"man7: proc_meminfo(5)","u":"https://man7.org/linux/man-pages/man5/proc_meminfo.5.html"}
  ],
  "memory-hierarchy": [
    {"t":"man7: numa(7)","u":"https://man7.org/linux/man-pages/man7/numa.7.html"},
    {"t":"Linux kernel docs: Memory management concepts","u":"https://docs.kernel.org/admin-guide/mm/concepts.html"},
    {"t":"Linux kernel docs: Huge Pages","u":"https://docs.kernel.org/admin-guide/mm/hugetlbpage.html"}
  ],
  "ml-llm-library-map": [
    {"t":"PyTorch docs","u":"https://pytorch.org/docs/stable/index.html"},
    {"t":"Hugging Face docs: Transformers","u":"https://huggingface.co/docs/transformers/index"},
    {"t":"vLLM docs","u":"https://docs.vllm.ai/en/latest/"},
    {"t":"scikit-learn user guide","u":"https://scikit-learn.org/stable/user_guide.html"}
  ],
  "mlops-lifecycle": [
    {"t":"Google Cloud: MLOps pipelines and automation","u":"https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning"},
    {"t":"MLflow docs","u":"https://mlflow.org/docs/latest/index.html"},
    {"t":"NeurIPS: Hidden Technical Debt in ML Systems","u":"https://papers.nips.cc/paper_files/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html"}
  ],
  "mlops-serving-monitoring": [
    {"t":"Evidently docs","u":"https://docs.evidentlyai.com/"},
    {"t":"KServe docs: Canary rollout","u":"https://kserve.github.io/website/latest/modelserving/v1beta1/rollout/canary/"},
    {"t":"KServe docs: Introduction","u":"https://kserve.github.io/website/docs/intro"}
  ],
  "mlops-training-pipelines": [
    {"t":"Kubeflow docs: Pipelines","u":"https://www.kubeflow.org/docs/components/pipelines/"},
    {"t":"Feast docs","u":"https://docs.feast.dev/"},
    {"t":"Kubernetes docs: Schedule GPUs","u":"https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/"}
  ],
  "nestjs-ddd-event-driven": [
    {"t":"NestJS docs: CQRS","u":"https://docs.nestjs.com/recipes/cqrs"},
    {"t":"NestJS docs: Events","u":"https://docs.nestjs.com/techniques/events"},
    {"t":"Martin Fowler: Bounded Context","u":"https://martinfowler.com/bliki/BoundedContext.html"},
    {"t":"Microsoft Learn: Transactional Outbox pattern","u":"https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-outbox-cosmos"}
  ],
  "nestjs-in-depth": [
    {"t":"NestJS docs: Modules","u":"https://docs.nestjs.com/modules"},
    {"t":"NestJS docs: Providers","u":"https://docs.nestjs.com/providers"},
    {"t":"NestJS docs: Request lifecycle","u":"https://docs.nestjs.com/faq/request-lifecycle"}
  ],
  "net-bgp-anycast": [
    {"t":"RFC 4271: BGP-4","u":"https://www.rfc-editor.org/rfc/rfc4271"},
    {"t":"RFC 4786: Anycast Operation of Authoritative Name Servers","u":"https://www.rfc-editor.org/rfc/rfc4786"}
  ],
  "net-ddos-edge": [
    {"t":"AWS Whitepaper: DDoS Resiliency Best Practices","u":"https://docs.aws.amazon.com/whitepapers/latest/aws-best-practices-ddos-resiliency/"},
    {"t":"RFC 4987: TCP SYN Flooding","u":"https://www.rfc-editor.org/rfc/rfc4987"}
  ],
  "net-dns": [
    {"t":"RFC 1034: DNS Concepts","u":"https://www.rfc-editor.org/rfc/rfc1034"},
    {"t":"RFC 1035: DNS Implementation","u":"https://www.rfc-editor.org/rfc/rfc1035"},
    {"t":"AWS docs: Route 53 routing policies","u":"https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html"}
  ],
  "net-dns-operations": [
    {"t":"RFC 1034: DNS Concepts","u":"https://www.rfc-editor.org/rfc/rfc1034"},
    {"t":"RFC 8767: Serving Stale Data","u":"https://www.rfc-editor.org/rfc/rfc8767"},
    {"t":"AWS docs: Route 53 routing policies","u":"https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html"}
  ],
  "net-errors-by-layer": [
    {"t":"man7: tcp(7)","u":"https://man7.org/linux/man-pages/man7/tcp.7.html"},
    {"t":"man7: errno(3)","u":"https://man7.org/linux/man-pages/man3/errno.3.html"},
    {"t":"RFC 9293: TCP","u":"https://www.rfc-editor.org/rfc/rfc9293"}
  ],
  "net-firewalls": [
    {"t":"AWS docs: Security groups","u":"https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html"},
    {"t":"AWS docs: Network ACLs","u":"https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html"},
    {"t":"OWASP: Top Ten","u":"https://owasp.org/www-project-top-ten/"}
  ],
  "net-grpc-production": [
    {"t":"gRPC docs: Core concepts","u":"https://grpc.io/docs/what-is-grpc/core-concepts/"},
    {"t":"gRPC docs: Deadlines","u":"https://grpc.io/docs/guides/deadlines/"},
    {"t":"gRPC: Load Balancing","u":"https://grpc.io/blog/grpc-load-balancing/"}
  ],
  "net-hops-paths": [
    {"t":"RFC 791: Internet Protocol","u":"https://www.rfc-editor.org/rfc/rfc791"},
    {"t":"RFC 792: ICMP","u":"https://www.rfc-editor.org/rfc/rfc792"},
    {"t":"man7: traceroute(8)","u":"https://man7.org/linux/man-pages/man8/traceroute.8.html"},
    {"t":"man7: ping(8)","u":"https://man7.org/linux/man-pages/man8/ping.8.html"}
  ],
  "net-http-caching": [
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"},
    {"t":"MDN: HTTP caching","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching"},
    {"t":"RFC 5861: stale-while-revalidate","u":"https://www.rfc-editor.org/rfc/rfc5861"}
  ],
  "net-http-tls": [
    {"t":"RFC 9110: HTTP Semantics","u":"https://www.rfc-editor.org/rfc/rfc9110"},
    {"t":"RFC 8446: TLS 1.3","u":"https://www.rfc-editor.org/rfc/rfc8446"},
    {"t":"MDN: An overview of HTTP","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview"}
  ],
  "net-https-errors": [
    {"t":"RFC 8446: TLS 1.3","u":"https://www.rfc-editor.org/rfc/rfc8446"},
    {"t":"MDN: Transport Layer Security","u":"https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security"},
    {"t":"OpenSSL docs: s_client","u":"https://docs.openssl.org/master/man1/openssl-s_client/"}
  ],
  "net-hybrid-connectivity": [
    {"t":"AWS docs: What is VPC peering","u":"https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html"},
    {"t":"AWS docs: What is AWS PrivateLink","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html"},
    {"t":"AWS docs: What is Transit Gateway","u":"https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html"}
  ],
  "net-ip-cidr": [
    {"t":"RFC 4632: CIDR","u":"https://www.rfc-editor.org/rfc/rfc4632"},
    {"t":"RFC 1918: Private Address Space","u":"https://www.rfc-editor.org/rfc/rfc1918"},
    {"t":"AWS docs: VPC CIDR blocks","u":"https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html"}
  ],
  "net-ipv6": [
    {"t":"RFC 8200: IPv6 Specification","u":"https://www.rfc-editor.org/rfc/rfc8200"},
    {"t":"RFC 4291: IPv6 Addressing Architecture","u":"https://www.rfc-editor.org/rfc/rfc4291"},
    {"t":"RFC 4861: Neighbor Discovery","u":"https://www.rfc-editor.org/rfc/rfc4861"}
  ],
  "net-isolation": [
    {"t":"NIST SP 800-207: Zero Trust Architecture","u":"https://csrc.nist.gov/pubs/sp/800/207/final"},
    {"t":"AWS docs: What are VPC endpoints","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/what-are-vpc-endpoints.html"},
    {"t":"Google Research: BeyondCorp","u":"https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/"}
  ],
  "net-l2-switching": [
    {"t":"Linux kernel docs: Linux Ethernet Bonding Driver","u":"https://www.kernel.org/doc/html/latest/networking/bonding.html"},
    {"t":"man7: bridge(8)","u":"https://man7.org/linux/man-pages/man8/bridge.8.html"},
    {"t":"man7: ip-link(8)","u":"https://man7.org/linux/man-pages/man8/ip-link.8.html"}
  ],
  "net-load-balancing": [
    {"t":"AWS docs: What is Elastic Load Balancing","u":"https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html"},
    {"t":"NGINX docs: HTTP load balancing","u":"https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/"},
    {"t":"Google SRE book: Load Balancing in the Datacenter","u":"https://sre.google/sre-book/load-balancing-datacenter/"}
  ],
  "net-nat-conntrack": [
    {"t":"RFC 3022: Traditional IP NAT","u":"https://www.rfc-editor.org/rfc/rfc3022"},
    {"t":"Netfilter: conntrack-tools manual","u":"https://conntrack-tools.netfilter.org/manual.html"},
    {"t":"kernel.org: nf_conntrack sysctl","u":"https://www.kernel.org/doc/html/latest/networking/nf_conntrack-sysctl.html"}
  ],
  "net-osi-tcpip": [
    {"t":"RFC 1122: Requirements for Internet Hosts","u":"https://www.rfc-editor.org/rfc/rfc1122"},
    {"t":"RFC 9293: TCP","u":"https://www.rfc-editor.org/rfc/rfc9293"},
    {"t":"RFC 791: Internet Protocol","u":"https://www.rfc-editor.org/rfc/rfc791"}
  ],
  "net-proxies-cdn": [
    {"t":"NGINX docs: Reverse proxy","u":"https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/"},
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"},
    {"t":"AWS docs: What is Amazon CloudFront","u":"https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html"}
  ],
  "net-proxies-hands-on": [
    {"t":"NGINX docs: Reverse proxy","u":"https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/"},
    {"t":"HAProxy: Configuration manual","u":"https://docs.haproxy.org/3.0/configuration.html"},
    {"t":"Envoy docs: Architecture overview","u":"https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/arch_overview"}
  ],
  "net-tcp-deep": [
    {"t":"RFC 9293: Transmission Control Protocol","u":"https://www.rfc-editor.org/rfc/rfc9293"},
    {"t":"man7: tcp(7)","u":"https://man7.org/linux/man-pages/man7/tcp.7.html"},
    {"t":"RFC 5681: TCP Congestion Control","u":"https://www.rfc-editor.org/rfc/rfc5681"}
  ],
  "net-tcp-vs-udp": [
    {"t":"RFC 768: UDP","u":"https://www.rfc-editor.org/rfc/rfc768"},
    {"t":"RFC 9293: TCP","u":"https://www.rfc-editor.org/rfc/rfc9293"},
    {"t":"RFC 9000: QUIC","u":"https://www.rfc-editor.org/rfc/rfc9000"}
  ],
  "net-troubleshooting": [
    {"t":"man7: traceroute(8)","u":"https://man7.org/linux/man-pages/man8/traceroute.8.html"},
    {"t":"curl: man page","u":"https://curl.se/docs/manpage.html"},
    {"t":"Wireshark: User Guide","u":"https://www.wireshark.org/docs/wsug_html_chunked/"}
  ],
  "net-vpc": [
    {"t":"AWS docs: What is Amazon VPC","u":"https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html"},
    {"t":"AWS docs: Route tables","u":"https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html"},
    {"t":"Google Cloud docs: VPC networks","u":"https://cloud.google.com/vpc/docs/vpc"}
  ],
  "node-web-frameworks": [
    {"t":"Node.js docs: Event loop, timers, nextTick","u":"https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick"},
    {"t":"Fastify docs","u":"https://fastify.dev/docs/latest/"},
    {"t":"Express docs: Production best practices","u":"https://expressjs.com/en/advanced/best-practice-performance.html"}
  ],
  "obs-alerting": [
    {"t":"Google SRE workbook: Alerting on SLOs","u":"https://sre.google/workbook/alerting-on-slos/"},
    {"t":"Prometheus docs: Alerting rules","u":"https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/"},
    {"t":"Prometheus docs: Alertmanager","u":"https://prometheus.io/docs/alerting/latest/alertmanager/"}
  ],
  "obs-dashboards": [
    {"t":"Grafana docs: Dashboard best practices","u":"https://grafana.com/docs/grafana/latest/dashboards/build-dashboards/best-practices/"},
    {"t":"Grafana docs: Dashboards","u":"https://grafana.com/docs/grafana/latest/dashboards/"},
    {"t":"Google SRE book: Monitoring Distributed Systems","u":"https://sre.google/sre-book/monitoring-distributed-systems/"}
  ],
  "obs-datadog-victoriametrics": [
    {"t":"VictoriaMetrics docs","u":"https://docs.victoriametrics.com/"},
    {"t":"Grafana docs","u":"https://grafana.com/docs/grafana/latest/"},
    {"t":"Datadog docs: Metrics","u":"https://docs.datadoghq.com/metrics/"},
    {"t":"Prometheus docs: Storage","u":"https://prometheus.io/docs/prometheus/latest/storage/"}
  ],
  "obs-golden-signals": [
    {"t":"Google SRE book: Monitoring (Four Golden Signals)","u":"https://sre.google/sre-book/monitoring-distributed-systems/"},
    {"t":"Grafana: The RED Method","u":"https://grafana.com/blog/the-red-method-how-to-instrument-your-services/"}
  ],
  "obs-intro": [
    {"t":"Google SRE book: Monitoring Distributed Systems","u":"https://sre.google/sre-book/monitoring-distributed-systems/"},
    {"t":"OpenTelemetry docs: Observability primer","u":"https://opentelemetry.io/docs/concepts/observability-primer/"},
    {"t":"OpenTelemetry docs: Signals","u":"https://opentelemetry.io/docs/concepts/signals/"}
  ],
  "obs-logging-pipeline": [
    {"t":"Grafana Loki docs: Architecture","u":"https://grafana.com/docs/loki/latest/get-started/architecture/"},
    {"t":"Fluent Bit docs: Buffering and storage","u":"https://docs.fluentbit.io/manual/data-pipeline/buffering"},
    {"t":"OpenTelemetry docs: Logs","u":"https://opentelemetry.io/docs/concepts/signals/logs/"}
  ],
  "obs-logs": [
    {"t":"OpenTelemetry docs: Logs","u":"https://opentelemetry.io/docs/concepts/signals/logs/"},
    {"t":"Grafana Loki docs","u":"https://grafana.com/docs/loki/latest/"}
  ],
  "obs-metrics": [
    {"t":"Prometheus docs: Querying basics","u":"https://prometheus.io/docs/prometheus/latest/querying/basics/"},
    {"t":"Prometheus docs: Histograms and summaries","u":"https://prometheus.io/docs/practices/histograms/"},
    {"t":"Prometheus docs: Metric types","u":"https://prometheus.io/docs/concepts/metric_types/"}
  ],
  "obs-otel-collector": [
    {"t":"OpenTelemetry docs: Collector","u":"https://opentelemetry.io/docs/collector/"},
    {"t":"OpenTelemetry docs: Sampling","u":"https://opentelemetry.io/docs/concepts/sampling/"},
    {"t":"OpenTelemetry docs: Collector configuration","u":"https://opentelemetry.io/docs/collector/configuration/"}
  ],
  "obs-profiling-synthetics": [
    {"t":"Grafana Pyroscope docs","u":"https://grafana.com/docs/pyroscope/latest/"},
    {"t":"Google Research: Google-Wide Profiling","u":"https://research.google/pubs/google-wide-profiling-a-continuous-profiling-infrastructure-for-data-centers/"},
    {"t":"MDN: Performance API","u":"https://developer.mozilla.org/en-US/docs/Web/API/Performance_API"}
  ],
  "obs-prometheus-deep": [
    {"t":"Prometheus docs: Instrumentation best practices","u":"https://prometheus.io/docs/practices/instrumentation/"},
    {"t":"Prometheus docs: Recording rules","u":"https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/"},
    {"t":"Prometheus docs: Storage","u":"https://prometheus.io/docs/prometheus/latest/storage/"}
  ],
  "obs-slo-as-code": [
    {"t":"OpenSLO spec","u":"https://github.com/OpenSLO/OpenSLO"},
    {"t":"Google SRE workbook: Implementing SLOs","u":"https://sre.google/workbook/implementing-slos/"},
    {"t":"Google SRE workbook: Alerting on SLOs","u":"https://sre.google/workbook/alerting-on-slos/"}
  ],
  "obs-traces": [
    {"t":"OpenTelemetry docs: Traces","u":"https://opentelemetry.io/docs/concepts/signals/traces/"},
    {"t":"W3C Trace Context","u":"https://www.w3.org/TR/trace-context/"},
    {"t":"OpenTelemetry docs: Context propagation","u":"https://opentelemetry.io/docs/concepts/context-propagation/"}
  ],
  "plan-cloud-selection": [
    {"t":"Microsoft Learn: Azure and AWS services comparison","u":"https://learn.microsoft.com/en-us/azure/architecture/aws-professional/services"},
    {"t":"Google Cloud: AWS, Azure, GCP service comparison","u":"https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison"},
    {"t":"AWS Well-Architected: Reliability pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html"}
  ],
  "plan-data-store-selection": [
    {"t":"AWS decision guide: Choosing a database","u":"https://docs.aws.amazon.com/decision-guides/latest/databases-on-aws-how-to-choose/databases-on-aws-how-to-choose.html"},
    {"t":"Martin Fowler: Polyglot Persistence","u":"https://martinfowler.com/bliki/PolyglotPersistence.html"},
    {"t":"Amazon Dynamo paper (SOSP 2007)","u":"https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf"}
  ],
  "plan-environments-namespaces": [
    {"t":"AWS whitepaper: Organizing Your AWS Environment","u":"https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html"},
    {"t":"Kubernetes docs: Namespaces","u":"https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/"},
    {"t":"Kubernetes docs: Multi-tenancy","u":"https://kubernetes.io/docs/concepts/security/multi-tenancy/"}
  ],
  "plan-failure-sla": [
    {"t":"Google SRE book: Embracing Risk","u":"https://sre.google/sre-book/embracing-risk/"},
    {"t":"Google SRE book: Service Level Objectives","u":"https://sre.google/sre-book/service-level-objectives/"},
    {"t":"AWS Well-Architected: Reliability pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html"},
    {"t":"AWS Fault Injection Service","u":"https://docs.aws.amazon.com/fis/latest/userguide/what-is.html"}
  ],
  "plan-global-traffic": [
    {"t":"Route 53 docs: Choosing a routing policy","u":"https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html"},
    {"t":"Route 53 docs: Configuring DNS failover","u":"https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html"},
    {"t":"AWS Global Accelerator docs","u":"https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html"},
    {"t":"Google Cloud: Load balancing overview","u":"https://cloud.google.com/load-balancing/docs/load-balancing-overview"}
  ],
  "plan-product-infra-blueprint": [
    {"t":"AWS Well-Architected Framework","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html"},
    {"t":"Microsoft Learn: Azure Well-Architected Framework","u":"https://learn.microsoft.com/en-us/azure/well-architected/"},
    {"t":"Google Cloud Architecture Framework","u":"https://cloud.google.com/architecture/framework"}
  ],
  "pr-ai-systems-design": [
    {"t":"Anthropic: Building effective agents","u":"https://www.anthropic.com/research/building-effective-agents"},
    {"t":"Anthropic docs: Prompt caching","u":"https://platform.claude.com/docs/en/build-with-claude/prompt-caching"},
    {"t":"Lewis et al.: Retrieval-Augmented Generation (paper)","u":"https://arxiv.org/abs/2005.11401"}
  ],
  "pr-api-design": [
    {"t":"Microsoft: RESTful web API design","u":"https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design"},
    {"t":"RFC 9110: HTTP Semantics","u":"https://www.rfc-editor.org/rfc/rfc9110.html"},
    {"t":"RFC 9457: Problem Details for HTTP APIs","u":"https://www.rfc-editor.org/rfc/rfc9457.html"}
  ],
  "pr-applied-crypto-pki": [
    {"t":"RFC 5280: X.509 PKI Certificate Profile","u":"https://www.rfc-editor.org/rfc/rfc5280.html"},
    {"t":"RFC 8446: TLS 1.3","u":"https://www.rfc-editor.org/rfc/rfc8446.html"},
    {"t":"OWASP Cryptographic Storage Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html"}
  ],
  "pr-architect-questions": [
    {"t":"AWS Well-Architected Framework","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html"},
    {"t":"Azure Well-Architected Framework","u":"https://learn.microsoft.com/en-us/azure/well-architected/"},
    {"t":"Google Cloud Architecture Framework","u":"https://cloud.google.com/architecture/framework"}
  ],
  "pr-architecture-styles": [
    {"t":"Microsoft Learn: Architecture styles","u":"https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/"},
    {"t":"Martin Fowler: Microservices","u":"https://martinfowler.com/articles/microservices.html"},
    {"t":"Martin Fowler: Monolith First","u":"https://martinfowler.com/bliki/MonolithFirst.html"}
  ],
  "pr-async-await": [
    {"t":"MDN: async function","u":"https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function"},
    {"t":"Python docs: Coroutines and Tasks","u":"https://docs.python.org/3/library/asyncio-task.html"},
    {"t":"Microsoft docs: Async programming scenarios","u":"https://learn.microsoft.com/en-us/dotnet/csharp/asynchronous-programming/async-scenarios"}
  ],
  "pr-auth": [
    {"t":"RFC 6749: OAuth 2.0","u":"https://www.rfc-editor.org/rfc/rfc6749.html"},
    {"t":"OpenID Connect Core 1.0","u":"https://openid.net/specs/openid-connect-core-1_0.html"},
    {"t":"RFC 7519: JSON Web Token","u":"https://www.rfc-editor.org/rfc/rfc7519.html"}
  ],
  "pr-backups-strategy": [
    {"t":"PostgreSQL docs: Continuous Archiving and PITR","u":"https://www.postgresql.org/docs/current/continuous-archiving.html"},
    {"t":"AWS S3 docs: Object Lock","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html"},
    {"t":"AWS Backup docs: What is AWS Backup","u":"https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html"}
  ],
  "pr-big-data": [
    {"t":"Apache Spark docs: Overview","u":"https://spark.apache.org/docs/latest/"},
    {"t":"Hadoop docs: HDFS Architecture","u":"https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html"},
    {"t":"Delta Lake docs","u":"https://docs.delta.io/index.html"}
  ],
  "pr-bitwise": [
    {"t":"RFC 4632: CIDR","u":"https://www.rfc-editor.org/rfc/rfc4632.html"},
    {"t":"Python docs: Bitwise operations","u":"https://docs.python.org/3/builtins/stdtypes.html"},
    {"t":"Redis docs: Bitmaps","u":"https://redis.io/docs/latest/develop/data-types/bitmaps/"}
  ],
  "pr-cap-pacelc": [
    {"t":"Brewer: CAP Twelve Years Later (InfoQ)","u":"https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/"},
    {"t":"Amazon: Dynamo paper (SOSP 2007)","u":"https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf"},
    {"t":"Jepsen: Consistency Models","u":"https://jepsen.io/consistency"}
  ],
  "pr-checksums-hashing": [
    {"t":"RFC 2104: HMAC","u":"https://www.rfc-editor.org/rfc/rfc2104.html"},
    {"t":"NIST FIPS 180-4: Secure Hash Standard","u":"https://csrc.nist.gov/pubs/fips/180-4/upd1/final"},
    {"t":"OWASP Cheat Sheet: Password Storage","u":"https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"}
  ],
  "pr-cloud-patterns": [
    {"t":"Azure Architecture Center: Cloud design patterns","u":"https://learn.microsoft.com/en-us/azure/architecture/patterns/"},
    {"t":"Fowler: Circuit Breaker","u":"https://martinfowler.com/bliki/CircuitBreaker.html"},
    {"t":"microservices.io: Saga pattern","u":"https://microservices.io/patterns/data/saga.html"}
  ],
  "pr-clusters": [
    {"t":"Raft consensus algorithm","u":"https://raft.github.io/"},
    {"t":"etcd docs: FAQ (quorum, cluster size)","u":"https://etcd.io/docs/v3.5/faq/"},
    {"t":"Kleppmann: How to do distributed locking","u":"https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html"}
  ],
  "pr-code-review-quality": [
    {"t":"Google Engineering Practices: Code Review","u":"https://google.github.io/eng-practices/review/"},
    {"t":"GitHub docs: About protected branches","u":"https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches"},
    {"t":"Google Eng Practices: Speed of code reviews","u":"https://google.github.io/eng-practices/review/reviewer/speed.html"}
  ],
  "pr-concurrency-parallelism": [
    {"t":"Python docs: threading","u":"https://docs.python.org/3/library/threading.html"},
    {"t":"Python docs: multiprocessing","u":"https://docs.python.org/3/library/multiprocessing.html"},
    {"t":"Go blog: Concurrency is not parallelism","u":"https://go.dev/blog/waza-talk"}
  ],
  "pr-data-modeling": [
    {"t":"PostgreSQL docs: Data Definition","u":"https://www.postgresql.org/docs/current/ddl.html"},
    {"t":"PostgreSQL docs: Explicit Locking","u":"https://www.postgresql.org/docs/current/explicit-locking.html"},
    {"t":"AWS DynamoDB docs: NoSQL data modeling","u":"https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html"}
  ],
  "pr-data-security": [
    {"t":"NIST SP 800-111: Storage Encryption","u":"https://csrc.nist.gov/pubs/sp/800/111/final"},
    {"t":"AWS KMS docs: Cryptography basics (envelope encryption)","u":"https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html"},
    {"t":"PCI SSC: Tokenization Guidelines","u":"https://listings.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf"}
  ],
  "pr-db-landscape": [
    {"t":"AWS: Purpose-built databases","u":"https://aws.amazon.com/products/databases/"},
    {"t":"Dynamo paper (Amazon)","u":"https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf"},
    {"t":"Martin Fowler: PolyglotPersistence","u":"https://martinfowler.com/bliki/PolyglotPersistence.html"}
  ],
  "pr-ddd": [
    {"t":"Martin Fowler: Bounded Context","u":"https://martinfowler.com/bliki/BoundedContext.html"},
    {"t":"Martin Fowler: Domain Driven Design","u":"https://martinfowler.com/bliki/DomainDrivenDesign.html"},
    {"t":"Microsoft Learn: Using domain analysis to model microservices","u":"https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis"}
  ],
  "pr-design-patterns": [
    {"t":"Fowler: Repository","u":"https://martinfowler.com/eaaCatalog/repository.html"},
    {"t":"Fowler: Unit of Work","u":"https://martinfowler.com/eaaCatalog/unitOfWork.html"},
    {"t":"Fowler: Dependency Injection","u":"https://martinfowler.com/articles/injection.html"}
  ],
  "pr-email-sms": [
    {"t":"RFC 7208: SPF","u":"https://www.rfc-editor.org/rfc/rfc7208.html"},
    {"t":"RFC 6376: DKIM Signatures","u":"https://www.rfc-editor.org/rfc/rfc6376.html"},
    {"t":"RFC 7489: DMARC","u":"https://www.rfc-editor.org/rfc/rfc7489.html"}
  ],
  "pr-encoding-serialization": [
    {"t":"RFC 3629: UTF-8","u":"https://www.rfc-editor.org/rfc/rfc3629.html"},
    {"t":"Protobuf docs: Encoding","u":"https://protobuf.dev/programming-guides/encoding/"},
    {"t":"RFC 4648: Base64 Data Encodings","u":"https://www.rfc-editor.org/rfc/rfc4648.html"}
  ],
  "pr-enterprise-integrations": [
    {"t":"RFC 7644: SCIM Protocol","u":"https://www.rfc-editor.org/rfc/rfc7644.html"},
    {"t":"OASIS: SAML 2.0 Technical Overview","u":"https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html"},
    {"t":"Stripe docs: Webhooks","u":"https://docs.stripe.com/webhooks"}
  ],
  "pr-error-handling": [
    {"t":"OWASP Top 10:2025 A10 Mishandling Exceptional Conditions","u":"https://top10.owasp.org/2025/A10_2025-Mishandling_of_Exceptional_Conditions/"},
    {"t":"OWASP Error Handling Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"},
    {"t":"RFC 9457: Problem Details for HTTP APIs","u":"https://www.rfc-editor.org/rfc/rfc9457.html"}
  ],
  "pr-event-loop": [
    {"t":"Node.js docs: Event Loop, Timers, nextTick","u":"https://nodejs.org/learn/asynchronous-work/event-loop-timers-and-nexttick"},
    {"t":"MDN: The event loop","u":"https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model"},
    {"t":"Python docs: asyncio event loop","u":"https://docs.python.org/3/library/asyncio-eventloop.html"}
  ],
  "pr-frontend-frameworks": [
    {"t":"React docs: Thinking in React","u":"https://react.dev/learn/thinking-in-react"},
    {"t":"Vue docs: Introduction","u":"https://vuejs.org/guide/introduction.html"},
    {"t":"Angular docs: Overview","u":"https://angular.dev/overview"}
  ],
  "pr-garbage-collection": [
    {"t":"Go docs: A Guide to the Go Garbage Collector","u":"https://go.dev/doc/gc-guide"},
    {"t":"Oracle: HotSpot GC Tuning Guide","u":"https://docs.oracle.com/en/java/javase/21/gctuning/introduction-garbage-collection-tuning.html"},
    {"t":"Python docs: gc module","u":"https://docs.python.org/3/library/gc.html"}
  ],
  "pr-http-versions": [
    {"t":"RFC 9113: HTTP/2","u":"https://www.rfc-editor.org/rfc/rfc9113.html"},
    {"t":"RFC 9114: HTTP/3","u":"https://www.rfc-editor.org/rfc/rfc9114.html"},
    {"t":"RFC 9000: QUIC","u":"https://www.rfc-editor.org/rfc/rfc9000.html"}
  ],
  "pr-idempotency": [
    {"t":"IETF draft: Idempotency-Key HTTP Header","u":"https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/"},
    {"t":"RFC 9110: Idempotent Methods","u":"https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods"},
    {"t":"Stripe docs: Idempotent requests","u":"https://docs.stripe.com/api/idempotent_requests"}
  ],
  "pr-ids-pagination": [
    {"t":"RFC 9562: UUIDs (v7)","u":"https://www.rfc-editor.org/rfc/rfc9562.html"},
    {"t":"PostgreSQL docs: LIMIT and OFFSET","u":"https://www.postgresql.org/docs/current/queries-limit.html"},
    {"t":"Slack API: Pagination","u":"https://docs.slack.dev/apis/web-api/pagination/"}
  ],
  "pr-input-validation": [
    {"t":"OWASP Input Validation Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"},
    {"t":"Alexis King: Parse, dont validate","u":"https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/"},
    {"t":"OWASP Injection Prevention Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Injection_Prevention_Cheat_Sheet.html"}
  ],
  "pr-integration-styles": [
    {"t":"Enterprise Integration Patterns: Messaging","u":"https://www.enterpriseintegrationpatterns.com/patterns/messaging/"},
    {"t":"Semantic Versioning 2.0.0","u":"https://semver.org/"},
    {"t":"Protobuf docs: Updating a message type","u":"https://protobuf.dev/programming-guides/proto3/#updating"}
  ],
  "pr-integration-testing": [
    {"t":"Testcontainers guides","u":"https://testcontainers.com/guides/"},
    {"t":"Pact docs: Introduction","u":"https://docs.pact.io/"},
    {"t":"Playwright docs: Intro","u":"https://playwright.dev/docs/intro"}
  ],
  "pr-multi-tenancy": [
    {"t":"AWS: SaaS Tenant Isolation Strategies","u":"https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/saas-lens.html"},
    {"t":"PostgreSQL docs: Row Security Policies","u":"https://www.postgresql.org/docs/current/ddl-rowsecurity.html"},
    {"t":"Azure Architecture Center: Multitenant architecture","u":"https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview"}
  ],
  "pr-network-isolation-deep": [
    {"t":"AWS VPC: Security groups","u":"https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html"},
    {"t":"Kubernetes docs: Network Policies","u":"https://kubernetes.io/docs/concepts/services-networking/network-policies/"},
    {"t":"NIST SP 800-207: Zero Trust Architecture","u":"https://csrc.nist.gov/pubs/sp/800/207/final"}
  ],
  "pr-network-plan": [
    {"t":"AWS docs: VPC security best practices","u":"https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-best-practices.html"},
    {"t":"RFC 1918: Private Address Space","u":"https://www.rfc-editor.org/rfc/rfc1918"},
    {"t":"Azure: Hub-spoke network topology","u":"https://learn.microsoft.com/en-us/azure/architecture/networking/architecture/hub-spoke"},
    {"t":"Google Cloud: VPC overview","u":"https://cloud.google.com/vpc/docs/vpc"}
  ],
  "pr-observability-plan": [
    {"t":"OpenTelemetry docs: Instrumentation","u":"https://opentelemetry.io/docs/concepts/instrumentation/"},
    {"t":"Google SRE book: Monitoring Distributed Systems","u":"https://sre.google/sre-book/monitoring-distributed-systems/"},
    {"t":"Google SRE workbook: Implementing SLOs","u":"https://sre.google/workbook/implementing-slos/"}
  ],
  "pr-owasp-2025": [
    {"t":"OWASP Top 10:2025","u":"https://top10.owasp.org/2025/"},
    {"t":"OWASP Cheat Sheet Series","u":"https://cheatsheetseries.owasp.org/"},
    {"t":"OWASP ASVS","u":"https://asvs.owasp.org/"}
  ],
  "pr-owasp-api-llm": [
    {"t":"OWASP API Security Top 10 2023","u":"https://api-security.owasp.org/editions/2023/en/0x11-t10/"},
    {"t":"OWASP Top 10 for LLM Applications","u":"https://genai.owasp.org/top-10-for-llm-applications-2026/"},
    {"t":"MCP spec: Security best practices","u":"https://modelcontextprotocol.io/docs/draft/tutorials/security/security_best_practices"}
  ],
  "pr-performance-testing": [
    {"t":"k6 docs: Running k6","u":"https://grafana.com/docs/k6/latest/get-started/running-k6/"},
    {"t":"Go docs: Diagnostics (profiling, tracing)","u":"https://go.dev/doc/diagnostics"},
    {"t":"Go blog: Profiling Go Programs","u":"https://go.dev/blog/pprof"}
  ],
  "pr-platforms": [
    {"t":"Go docs: Effective Go","u":"https://go.dev/doc/effective_go"},
    {"t":"Node.js docs: Dont block the event loop","u":"https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop"},
    {"t":"The Rust Book","u":"https://doc.rust-lang.org/book/"}
  ],
  "pr-principal-playbook": [
    {"t":"AWS Well-Architected Framework","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html"},
    {"t":"Google SRE book: Launch Coordination Checklist","u":"https://sre.google/sre-book/launch-checklist/"},
    {"t":"Google Cloud Architecture Framework","u":"https://cloud.google.com/architecture/framework"}
  ],
  "pr-privacy": [
    {"t":"GDPR text: Article 17 Right to erasure","u":"https://gdpr-info.eu/art-17-gdpr/"},
    {"t":"GDPR text: Article 25 Data protection by design","u":"https://gdpr-info.eu/art-25-gdpr/"},
    {"t":"OWASP Cheat Sheet: User Privacy Protection","u":"https://cheatsheetseries.owasp.org/cheatsheets/User_Privacy_Protection_Cheat_Sheet.html"}
  ],
  "pr-queue-kinds": [
    {"t":"Amazon SQS: dead-letter queues","u":"https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html"},
    {"t":"RabbitMQ docs: Queues","u":"https://www.rabbitmq.com/docs/queues"},
    {"t":"Apache Kafka docs: Introduction","u":"https://kafka.apache.org/documentation/#introduction"}
  ],
  "pr-race-deadlock": [
    {"t":"PostgreSQL docs: Explicit Locking","u":"https://www.postgresql.org/docs/current/explicit-locking.html"},
    {"t":"PostgreSQL docs: Transaction Isolation","u":"https://www.postgresql.org/docs/current/transaction-iso.html"},
    {"t":"Go docs: Data Race Detector","u":"https://go.dev/doc/articles/race_detector"}
  ],
  "pr-rate-limiters": [
    {"t":"Stripe: Rate limiters and load shedders","u":"https://stripe.com/blog/rate-limiters"},
    {"t":"Google SRE book: Handling Overload","u":"https://sre.google/sre-book/handling-overload/"},
    {"t":"RFC 6585: 429 Too Many Requests","u":"https://www.rfc-editor.org/rfc/rfc6585.html#section-4"}
  ],
  "pr-realtime-protocols": [
    {"t":"MDN: Server-sent events","u":"https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events"},
    {"t":"RFC 6455: The WebSocket Protocol","u":"https://www.rfc-editor.org/rfc/rfc6455.html"},
    {"t":"gRPC docs: Core concepts","u":"https://grpc.io/docs/what-is-grpc/core-concepts/"}
  ],
  "pr-scaling-kinds": [
    {"t":"AWS Well-Architected: Reliability pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/framework/reliability.html"},
    {"t":"Kubernetes docs: Horizontal Pod Autoscaling","u":"https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"}
  ],
  "pr-security-ops": [
    {"t":"NIST SP 800-40r4: Patch Management","u":"https://csrc.nist.gov/pubs/sp/800/40/r4/final"},
    {"t":"FIRST: CVSS v3.1 Specification","u":"https://www.first.org/cvss/v3.1/specification-document"},
    {"t":"MITRE ATT&CK","u":"https://attack.mitre.org/"}
  ],
  "pr-security-owasp": [
    {"t":"OWASP Top 10","u":"https://owasp.org/projects/top-ten"},
    {"t":"OWASP Cheat Sheet Series","u":"https://cheatsheetseries.owasp.org/"},
    {"t":"OWASP ASVS","u":"https://asvs.owasp.org/"}
  ],
  "pr-singletons": [
    {"t":"Fowler: Registry","u":"https://martinfowler.com/eaaCatalog/registry.html"},
    {"t":"Kubernetes docs: Leases","u":"https://kubernetes.io/docs/concepts/architecture/leases/"},
    {"t":"etcd docs: API guarantees and leases","u":"https://etcd.io/docs/v3.5/learning/api/"}
  ],
  "pr-sizing": [
    {"t":"Google SRE book: Software Engineering in SRE","u":"https://sre.google/sre-book/software-engineering-in-sre/"},
    {"t":"AWS Well-Architected: Performance Efficiency","u":"https://docs.aws.amazon.com/wellarchitected/latest/performance-efficiency-pillar/welcome.html"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"}
  ],
  "pr-solid": [
    {"t":"Fowler: Refactoring catalog","u":"https://refactoring.com/catalog/"},
    {"t":"Fowler: Dependency Injection","u":"https://martinfowler.com/articles/injection.html"},
    {"t":"Fowler: Inversion of Control","u":"https://martinfowler.com/bliki/InversionOfControl.html"}
  ],
  "pr-tenant-isolation-deep": [
    {"t":"AWS: SaaS Tenant Isolation Strategies","u":"https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/saas-lens.html"},
    {"t":"PostgreSQL docs: Row Security Policies","u":"https://www.postgresql.org/docs/current/ddl-rowsecurity.html"},
    {"t":"Kubernetes docs: Multi-tenancy","u":"https://kubernetes.io/docs/concepts/security/multi-tenancy/"}
  ],
  "pr-test-strategy": [
    {"t":"Martin Fowler: Test Pyramid","u":"https://martinfowler.com/bliki/TestPyramid.html"},
    {"t":"Google SRE book: Testing for Reliability","u":"https://sre.google/sre-book/testing-reliability/"},
    {"t":"Martin Fowler: Contract Test","u":"https://martinfowler.com/bliki/ContractTest.html"}
  ],
  "pr-third-party-deps": [
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"},
    {"t":"Fowler: CircuitBreaker","u":"https://martinfowler.com/bliki/CircuitBreaker.html"},
    {"t":"AWS Builders Library: Timeouts, retries and backoff with jitter","u":"https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter"}
  ],
  "pr-threat-modeling": [
    {"t":"OWASP Threat Modeling Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html"},
    {"t":"Threat Modeling Manifesto","u":"https://www.threatmodelingmanifesto.org/"},
    {"t":"Microsoft: STRIDE threats","u":"https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats"}
  ],
  "pr-time-timestamps": [
    {"t":"RFC 3339: Date and Time on the Internet","u":"https://www.rfc-editor.org/rfc/rfc3339.html"},
    {"t":"IANA Time Zone Database","u":"https://www.iana.org/time-zones"},
    {"t":"Python docs: zoneinfo","u":"https://docs.python.org/3/library/zoneinfo.html"}
  ],
  "pr-unit-testing-craft": [
    {"t":"pytest docs: Get started","u":"https://docs.pytest.org/en/stable/getting-started.html"},
    {"t":"Jest docs: Getting Started","u":"https://jestjs.io/docs/getting-started"},
    {"t":"JUnit 5 User Guide","u":"https://docs.junit.org/6.1.3/overview.html"}
  ],
  "pr-validate-yourself": [
    {"t":"Google SRE book: Launch Coordination Checklist","u":"https://sre.google/sre-book/launch-checklist/"},
    {"t":"Google SRE book: Testing for Reliability","u":"https://sre.google/sre-book/testing-reliability/"}
  ],
  "processes-linux": [
    {"t":"man7: signal(7)","u":"https://man7.org/linux/man-pages/man7/signal.7.html"},
    {"t":"man7: credentials(7)","u":"https://man7.org/linux/man-pages/man7/credentials.7.html"},
    {"t":"Kubernetes docs: Pod termination","u":"https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination"}
  ],
  "python-infra-toolbox": [
    {"t":"Python docs: subprocess","u":"https://docs.python.org/3/library/subprocess.html"},
    {"t":"Python docs: asyncio","u":"https://docs.python.org/3/library/asyncio.html"},
    {"t":"Boto3 docs","u":"https://boto3.amazonaws.com/v1/documentation/api/latest/index.html"},
    {"t":"Python docs: pathlib","u":"https://docs.python.org/3/library/pathlib.html"}
  ],
  "python-web-frameworks": [
    {"t":"FastAPI docs","u":"https://fastapi.tiangolo.com/"},
    {"t":"Django docs: Deployment checklist","u":"https://docs.djangoproject.com/en/stable/howto/deployment/checklist/"},
    {"t":"Flask docs: Deploying to production","u":"https://flask.palletsprojects.com/en/stable/deploying/"}
  ],
  "raid-levels-deep": [
    {"t":"Linux kernel docs: md","u":"https://docs.kernel.org/admin-guide/md.html"},
    {"t":"OpenZFS docs: RAIDZ","u":"https://openzfs.github.io/openzfs-docs/Basic%20Concepts/RAIDZ.html"},
    {"t":"man7: mdadm(8)","u":"https://man7.org/linux/man-pages/man8/mdadm.8.html"}
  ],
  "random-numbers": [
    {"t":"man7: random(7)","u":"https://man7.org/linux/man-pages/man7/random.7.html"},
    {"t":"man7: getrandom(2)","u":"https://man7.org/linux/man-pages/man2/getrandom.2.html"},
    {"t":"NIST: SP 800-90A Rev. 1","u":"https://csrc.nist.gov/pubs/sp/800/90/a/r1/final"}
  ],
  "redis-deep": [
    {"t":"Redis docs: Data types","u":"https://redis.io/docs/latest/develop/data-types/"},
    {"t":"Redis docs: Persistence","u":"https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/"},
    {"t":"Redis docs: Distributed locks","u":"https://redis.io/docs/latest/develop/use/patterns/distributed-locks/"},
    {"t":"Redis docs: Cluster spec","u":"https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/"}
  ],
  "regex-for-engineers": [
    {"t":"Python docs: re module","u":"https://docs.python.org/3/library/re.html"},
    {"t":"man7: regex(7)","u":"https://man7.org/linux/man-pages/man7/regex.7.html"},
    {"t":"MDN: Regular expressions","u":"https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions"},
    {"t":"OWASP: Regular expression DoS (ReDoS)","u":"https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS"}
  ],
  "rel-bcdr": [
    {"t":"AWS whitepaper: Disaster recovery options in the cloud","u":"https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html"},
    {"t":"Google Cloud: Disaster recovery planning guide","u":"https://cloud.google.com/architecture/dr-scenarios-planning-guide"},
    {"t":"Azure: Reliability guidance overview","u":"https://learn.microsoft.com/en-us/azure/reliability/reliability-guidance-overview"}
  ],
  "rel-capacity-planning": [
    {"t":"Google SRE book: Software Engineering in SRE","u":"https://sre.google/sre-book/software-engineering-in-sre/"},
    {"t":"k6 docs: Load test types","u":"https://grafana.com/docs/k6/latest/testing-guides/test-types/"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"}
  ],
  "rel-cert-operations": [
    {"t":"cert-manager docs","u":"https://cert-manager.io/docs/"},
    {"t":"Lets Encrypt: How It Works","u":"https://letsencrypt.org/how-it-works/"},
    {"t":"RFC 8555: ACME","u":"https://www.rfc-editor.org/rfc/rfc8555"}
  ],
  "rel-chaos-engineering": [
    {"t":"Principles of Chaos Engineering","u":"https://principlesofchaos.org/"},
    {"t":"AWS Fault Injection Service docs","u":"https://docs.aws.amazon.com/fis/latest/userguide/what-is.html"},
    {"t":"Chaos Mesh docs","u":"https://chaos-mesh.org/docs/"}
  ],
  "rel-dependency-analysis": [
    {"t":"Google SRE book: Embracing Risk","u":"https://sre.google/sre-book/embracing-risk/"},
    {"t":"AWS Well-Architected: Design principles","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-principles.html"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"}
  ],
  "rel-deployments": [
    {"t":"Google SRE book: Release Engineering","u":"https://sre.google/sre-book/release-engineering/"},
    {"t":"Kubernetes docs: Deployments","u":"https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"},
    {"t":"Argo Rollouts docs","u":"https://argo-rollouts.readthedocs.io/en/stable/"},
    {"t":"Martin Fowler: BlueGreenDeployment","u":"https://martinfowler.com/bliki/BlueGreenDeployment.html"}
  ],
  "rel-dr-drills": [
    {"t":"AWS Well-Architected: Disaster recovery objectives","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/disaster-recovery-dr-objectives.html"},
    {"t":"AWS whitepaper: DR of workloads on AWS","u":"https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html"},
    {"t":"Principles of Chaos Engineering","u":"https://principlesofchaos.org/"}
  ],
  "rel-error-budgets": [
    {"t":"Google SRE workbook: Error Budget Policy","u":"https://sre.google/workbook/error-budget-policy/"},
    {"t":"Google SRE workbook: Alerting on SLOs","u":"https://sre.google/workbook/alerting-on-slos/"},
    {"t":"Google SRE book: Embracing Risk","u":"https://sre.google/sre-book/embracing-risk/"}
  ],
  "rel-ha": [
    {"t":"AWS Well-Architected: Reliability Pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html"},
    {"t":"Azure Well-Architected: Reliability pillar","u":"https://learn.microsoft.com/en-us/azure/well-architected/reliability/"},
    {"t":"Google Cloud: Architecture Framework Reliability","u":"https://cloud.google.com/architecture/framework/reliability"}
  ],
  "rel-incident-comms": [
    {"t":"Google SRE book: Managing Incidents","u":"https://sre.google/sre-book/managing-incidents/"},
    {"t":"Google SRE book: Postmortem Culture","u":"https://sre.google/sre-book/postmortem-culture/"},
    {"t":"Atlassian: Incident Handbook","u":"https://www.atlassian.com/incident-management/handbook"}
  ],
  "rel-incident-management": [
    {"t":"Google SRE book: Managing Incidents","u":"https://sre.google/sre-book/managing-incidents/"},
    {"t":"Google SRE book: Postmortem Culture","u":"https://sre.google/sre-book/postmortem-culture/"},
    {"t":"Google SRE workbook: Incident Response","u":"https://sre.google/workbook/incident-response/"}
  ],
  "rel-measure-resource-needs": [
    {"t":"Kubernetes docs: Resource management for Pods and containers","u":"https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/"},
    {"t":"Kubernetes docs: Vertical Pod Autoscaling","u":"https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/"},
    {"t":"man7: proc(5)","u":"https://man7.org/linux/man-pages/man5/proc.5.html"}
  ],
  "rel-runbooks-oncall": [
    {"t":"Google SRE Book: Being On-Call","u":"https://sre.google/sre-book/being-on-call/"},
    {"t":"Google SRE Book: Effective Troubleshooting","u":"https://sre.google/sre-book/effective-troubleshooting/"},
    {"t":"Google SRE Workbook: On-Call","u":"https://sre.google/workbook/on-call/"}
  ],
  "rel-safe-config-changes": [
    {"t":"Google SRE Workbook: Configuration Design and Best Practices","u":"https://sre.google/workbook/configuration-design/"},
    {"t":"Google SRE Workbook: Configuration Specifics","u":"https://sre.google/workbook/configuration-specifics/"},
    {"t":"Google SRE Workbook: Canarying Releases","u":"https://sre.google/workbook/canarying-releases/"}
  ],
  "rel-sli-slo-sla": [
    {"t":"Google SRE book: Service Level Objectives","u":"https://sre.google/sre-book/service-level-objectives/"},
    {"t":"Google SRE workbook: Implementing SLOs","u":"https://sre.google/workbook/implementing-slos/"},
    {"t":"AWS: Compute SLA","u":"https://aws.amazon.com/compute/sla/"}
  ],
  "release-engineering": [
    {"t":"Semantic Versioning 2.0.0","u":"https://semver.org/"},
    {"t":"Martin Fowler: Blue Green Deployment","u":"https://martinfowler.com/bliki/BlueGreenDeployment.html"},
    {"t":"Google SRE Workbook: Canarying Releases","u":"https://sre.google/workbook/canarying-releases/"}
  ],
  "runtime-threads-in-containers": [
    {"t":"Kubernetes docs: Resource management for Pods and containers","u":"https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/"},
    {"t":"Linux kernel docs: CFS bandwidth control","u":"https://www.kernel.org/doc/html/latest/scheduler/sched-bwc.html"},
    {"t":"Go: runtime package","u":"https://pkg.go.dev/runtime#GOMAXPROCS"}
  ],
  "s3-deep": [
    {"t":"AWS docs: S3 User Guide","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html"},
    {"t":"AWS docs: S3 multipart upload","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html"},
    {"t":"AWS docs: S3 Event Notifications","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html"}
  ],
  "sd-patterns-catalog": [
    {"t":"Azure Architecture Center: Cloud design patterns","u":"https://learn.microsoft.com/en-us/azure/architecture/patterns/"},
    {"t":"AWS Builders Library","u":"https://aws.amazon.com/builders-library/"},
    {"t":"Martin Fowler: Circuit Breaker","u":"https://martinfowler.com/bliki/CircuitBreaker.html"}
  ],
  "sql-basics-joins": [
    {"t":"PostgreSQL docs: Joins Between Tables","u":"https://www.postgresql.org/docs/current/tutorial-join.html"},
    {"t":"PostgreSQL docs: Table Expressions (FROM, JOIN)","u":"https://www.postgresql.org/docs/current/queries-table-expressions.html"}
  ],
  "sql-ctes-advanced": [
    {"t":"PostgreSQL docs: WITH Queries (CTEs)","u":"https://www.postgresql.org/docs/current/queries-with.html"},
    {"t":"PostgreSQL docs: Using EXPLAIN","u":"https://www.postgresql.org/docs/current/using-explain.html"}
  ],
  "sql-window-functions": [
    {"t":"PostgreSQL docs: Window Functions tutorial","u":"https://www.postgresql.org/docs/current/tutorial-window.html"},
    {"t":"PostgreSQL docs: Window Functions reference","u":"https://www.postgresql.org/docs/current/functions-window.html"}
  ],
  "staff-cells-blast-radius": [
    {"t":"AWS Builders Library: Workload isolation using shuffle-sharding","u":"https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/"},
    {"t":"AWS Builders Library: Static stability using Availability Zones","u":"https://aws.amazon.com/builders-library/static-stability-using-availability-zones/"},
    {"t":"AWS whitepaper: What is a cell-based architecture","u":"https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/what-is-a-cell-based-architecture.html"}
  ],
  "staff-consensus-consistency": [
    {"t":"Raft paper","u":"https://raft.github.io/raft.pdf"},
    {"t":"etcd docs: Learning","u":"https://etcd.io/docs/latest/learning/"},
    {"t":"Kleppmann: How to do distributed locking","u":"https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html"},
    {"t":"ZooKeeper docs: Overview","u":"https://zookeeper.apache.org/doc/r3.9.4/zookeeperOver.html"}
  ],
  "staff-design-docs": [
    {"t":"ADR GitHub organization","u":"https://adr.github.io/"},
    {"t":"Python PEP 1: PEP Purpose and Guidelines","u":"https://peps.python.org/pep-0001/"},
    {"t":"Rust RFC template","u":"https://github.com/rust-lang/rfcs/blob/master/0000-template.md"}
  ],
  "staff-ebpf-cilium": [
    {"t":"Cilium docs: Introduction","u":"https://docs.cilium.io/en/stable/overview/intro/"},
    {"t":"ebpf.io: What is eBPF","u":"https://ebpf.io/what-is-ebpf/"},
    {"t":"Tetragon docs: Overview","u":"https://tetragon.io/docs/overview/"}
  ],
  "staff-exactly-once": [
    {"t":"Microservices.io: Transactional outbox","u":"https://microservices.io/patterns/data/transactional-outbox.html"},
    {"t":"Debezium docs: Outbox event router","u":"https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html"},
    {"t":"Kafka docs: Message delivery semantics","u":"https://kafka.apache.org/documentation/#semantics"},
    {"t":"Microservices.io: Saga pattern","u":"https://microservices.io/patterns/data/saga.html"}
  ],
  "staff-influence": [
    {"t":"Google SRE workbook: Engagement Model","u":"https://sre.google/workbook/engagement-model/"},
    {"t":"StaffEng: Guides","u":"https://staffeng.com/guides/"},
    {"t":"Google SRE book: Communication and Collaboration","u":"https://sre.google/sre-book/communication-and-collaboration/"}
  ],
  "staff-interview-loop": [
    {"t":"StaffEng: What do Staff engineers actually do","u":"https://staffeng.com/guides/what-do-staff-engineers-actually-do/"},
    {"t":"StaffEng: Staff archetypes","u":"https://staffeng.com/guides/staff-archetypes/"}
  ],
  "staff-kafka-deep": [
    {"t":"Kafka docs: Design","u":"https://kafka.apache.org/documentation/#design"},
    {"t":"Kafka docs: KRaft","u":"https://kafka.apache.org/documentation/#kraft"},
    {"t":"Kafka docs: Log compaction","u":"https://kafka.apache.org/documentation/#compaction"}
  ],
  "staff-large-incidents": [
    {"t":"Google SRE book: Managing Incidents","u":"https://sre.google/sre-book/managing-incidents/"},
    {"t":"Google SRE book: Postmortem Culture","u":"https://sre.google/sre-book/postmortem-culture/"},
    {"t":"PagerDuty Incident Response docs","u":"https://response.pagerduty.com/"}
  ],
  "staff-migrations-at-scale": [
    {"t":"Martin Fowler: StranglerFigApplication","u":"https://martinfowler.com/bliki/StranglerFigApplication.html"},
    {"t":"Google SRE book: Release Engineering","u":"https://sre.google/sre-book/release-engineering/"},
    {"t":"Martin Fowler: ParallelChange","u":"https://martinfowler.com/bliki/ParallelChange.html"}
  ],
  "staff-multi-region-data": [
    {"t":"DynamoDB docs: Global tables","u":"https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html"},
    {"t":"Shapiro et al.: Conflict-free Replicated Data Types","u":"https://inria.hal.science/inria-00555588/document"},
    {"t":"Spanner docs: Replication","u":"https://cloud.google.com/spanner/docs/replication"}
  ],
  "staff-overload-metastable": [
    {"t":"Bronson et al.: Metastable Failures in Distributed Systems","u":"https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf"},
    {"t":"AWS Builders Library: Timeouts, retries and backoff with jitter","u":"https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/"},
    {"t":"AWS Builders Library: Using load shedding to avoid overload","u":"https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/"},
    {"t":"Google SRE book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"}
  ],
  "staff-platform-engineering": [
    {"t":"CNCF: Platforms White Paper","u":"https://tag-app-delivery.cncf.io/whitepapers/platforms/"},
    {"t":"Backstage docs: What is Backstage","u":"https://backstage.io/docs/overview/what-is-backstage"},
    {"t":"Kubernetes docs: Multi-tenancy","u":"https://kubernetes.io/docs/concepts/security/multi-tenancy/"}
  ],
  "staff-postgres-at-scale": [
    {"t":"PostgreSQL docs: MVCC intro","u":"https://www.postgresql.org/docs/current/mvcc-intro.html"},
    {"t":"PostgreSQL docs: Routine Vacuuming","u":"https://www.postgresql.org/docs/current/routine-vacuuming.html"},
    {"t":"PgBouncer docs: Config","u":"https://www.pgbouncer.org/config.html"},
    {"t":"PostgreSQL docs: Logical Replication","u":"https://www.postgresql.org/docs/current/logical-replication.html"}
  ],
  "staff-production-readiness": [
    {"t":"Google SRE book: Eliminating Toil","u":"https://sre.google/sre-book/eliminating-toil/"},
    {"t":"Google SRE book: Being On-Call","u":"https://sre.google/sre-book/being-on-call/"},
    {"t":"Google SRE book: Launch Coordination Checklist","u":"https://sre.google/sre-book/launch-checklist/"}
  ],
  "staff-queueing-tail-latency": [
    {"t":"Dean and Barroso: The Tail at Scale","u":"https://research.google/pubs/the-tail-at-scale/"},
    {"t":"Google SRE book: Handling Overload","u":"https://sre.google/sre-book/handling-overload/"},
    {"t":"AWS Builders Library: Timeouts, retries and backoff with jitter","u":"https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/"}
  ],
  "staff-service-mesh": [
    {"t":"Istio docs: Ambient mode overview","u":"https://istio.io/latest/docs/ambient/overview/"},
    {"t":"Istio docs: Architecture","u":"https://istio.io/latest/docs/ops/deployment/architecture/"},
    {"t":"Linkerd docs: Architecture","u":"https://linkerd.io/2/reference/architecture/"}
  ],
  "staff-supply-chain": [
    {"t":"SLSA spec v1.0","u":"https://slsa.dev/spec/v1.0/"},
    {"t":"Sigstore docs: Cosign signing overview","u":"https://docs.sigstore.dev/cosign/signing/overview/"},
    {"t":"CycloneDX specification overview","u":"https://cyclonedx.org/specification/overview/"},
    {"t":"Kubernetes docs: Admission Controllers","u":"https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/"},
    {"t":"in-toto: Attestation framework spec","u":"https://github.com/in-toto/attestation"},
    {"t":"OpenSSF Scorecard: checks","u":"https://github.com/ossf/scorecard/blob/main/docs/checks.md"},
    {"t":"NIST SP 800-218: SSDF","u":"https://csrc.nist.gov/pubs/sp/800/218/final"}
  ],
  "staff-tech-strategy": [
    {"t":"Amazon 2015 shareholder letter (two-way doors)","u":"https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders"},
    {"t":"Martin Fowler: Technical Debt","u":"https://martinfowler.com/bliki/TechnicalDebt.html"},
    {"t":"AWS Well-Architected: Cost optimization pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html"}
  ],
  "staff-terraform-at-scale": [
    {"t":"Terraform docs: Backends","u":"https://developer.hashicorp.com/terraform/language/backend"},
    {"t":"Terraform docs: Import","u":"https://developer.hashicorp.com/terraform/language/import"},
    {"t":"OPA docs: Policy language","u":"https://www.openpolicyagent.org/docs/latest/policy-language/"},
    {"t":"Terraform docs: Module structure","u":"https://developer.hashicorp.com/terraform/language/modules/develop/structure"}
  ],
  "staff-time-ordering": [
    {"t":"Lamport: Time, Clocks, and the Ordering of Events","u":"https://lamport.azurewebsites.net/pubs/time-clocks.pdf"},
    {"t":"Spanner paper","u":"https://research.google/pubs/spanner-googles-globally-distributed-database-2/"},
    {"t":"Spanner docs: TrueTime and external consistency","u":"https://cloud.google.com/spanner/docs/true-time-external-consistency"}
  ],
  "staff-zero-downtime-migrations": [
    {"t":"PostgreSQL docs: ALTER TABLE","u":"https://www.postgresql.org/docs/current/sql-altertable.html"},
    {"t":"PostgreSQL docs: CREATE INDEX","u":"https://www.postgresql.org/docs/current/sql-createindex.html"},
    {"t":"Martin Fowler: ParallelChange","u":"https://martinfowler.com/bliki/ParallelChange.html"}
  ],
  "staff-zero-trust-secrets": [
    {"t":"NIST SP 800-207: Zero Trust Architecture","u":"https://csrc.nist.gov/pubs/sp/800/207/final"},
    {"t":"SPIFFE docs: Concepts","u":"https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/"},
    {"t":"Vault docs: Secrets engines","u":"https://developer.hashicorp.com/vault/docs/secrets"},
    {"t":"Kubernetes docs: Service Accounts","u":"https://kubernetes.io/docs/concepts/security/service-accounts/"}
  ],
  "static-site-hosting": [
    {"t":"Amazon S3 docs: Hosting a static website","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html"},
    {"t":"MDN: HTTP caching","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching"},
    {"t":"RFC 9111: HTTP Caching","u":"https://www.rfc-editor.org/rfc/rfc9111"},
    {"t":"GitHub Pages docs","u":"https://docs.github.com/en/pages"}
  ],
  "storage-io": [
    {"t":"man7: iostat(1)","u":"https://man7.org/linux/man-pages/man1/iostat.1.html"},
    {"t":"AWS docs: EBS volume types","u":"https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html"},
    {"t":"Linux kernel docs: Block layer","u":"https://docs.kernel.org/block/index.html"}
  ],
  "storage-kinds-map": [
    {"t":"AWS: What is object storage","u":"https://aws.amazon.com/what-is/object-storage/"},
    {"t":"Amazon S3 user guide","u":"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html"},
    {"t":"Amazon EBS user guide","u":"https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html"},
    {"t":"Amazon EFS user guide","u":"https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html"}
  ],
  "terraform-production-workflow": [
    {"t":"Terraform docs: Remote state","u":"https://developer.hashicorp.com/terraform/language/state/remote"},
    {"t":"Terraform docs: S3 backend","u":"https://developer.hashicorp.com/terraform/language/backend/s3"},
    {"t":"Terraform docs: Refactoring with moved blocks","u":"https://developer.hashicorp.com/terraform/language/modules/develop/refactoring"},
    {"t":"Terraform docs: Import","u":"https://developer.hashicorp.com/terraform/language/import"}
  ],
  "transpilers-bundlers": [
    {"t":"esbuild docs: Getting started","u":"https://esbuild.github.io/getting-started/"},
    {"t":"webpack: Concepts","u":"https://webpack.js.org/concepts/"},
    {"t":"Babel docs: Usage guide","u":"https://babeljs.io/docs/usage"}
  ],
  "ts-platform-toolbox": [
    {"t":"TypeScript Handbook","u":"https://www.typescriptlang.org/docs/handbook/intro.html"},
    {"t":"Node.js docs: Event loop, timers, nextTick","u":"https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick"},
    {"t":"Zod docs","u":"https://zod.dev/"},
    {"t":"AWS CDK developer guide","u":"https://docs.aws.amazon.com/cdk/v2/guide/home.html"}
  ],
  "uuid-guid-deep": [
    {"t":"RFC 9562: UUIDs","u":"https://www.rfc-editor.org/rfc/rfc9562"},
    {"t":"PostgreSQL docs: UUID type","u":"https://www.postgresql.org/docs/current/datatype-uuid.html"},
    {"t":"ULID spec","u":"https://github.com/ulid/spec"}
  ],
  "virtualization-deep": [
    {"t":"KVM docs","u":"https://www.linux-kvm.org/page/Documents"},
    {"t":"Firecracker: design doc","u":"https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md"},
    {"t":"libvirt docs","u":"https://libvirt.org/docs.html"},
    {"t":"Proxmox VE admin guide","u":"https://pve.proxmox.com/pve-docs/pve-admin-guide.html"}
  ],
  "vms": [
    {"t":"KVM project: Documentation","u":"https://linux-kvm.org/page/Documents"},
    {"t":"AWS docs: Nitro System components","u":"https://docs.aws.amazon.com/whitepapers/latest/security-design-of-aws-nitro-system/the-components-of-the-nitro-system.html"},
    {"t":"Linux kernel docs: KVM API","u":"https://docs.kernel.org/virt/kvm/api.html"}
  ],
  "web-service-production-checklist": [
    {"t":"The Twelve-Factor App","u":"https://12factor.net/"},
    {"t":"Kubernetes docs: Liveness, readiness, startup probes","u":"https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/"},
    {"t":"OWASP: REST Security Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html"}
  ],
  "windows-active-directory": [
    {"t":"Microsoft Learn: Active Directory Domain Services overview","u":"https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/get-started/virtual-dc/active-directory-domain-services-overview"},
    {"t":"Microsoft Learn: Group Policy overview","u":"https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-overview"},
    {"t":"Microsoft Learn: Kerberos authentication overview","u":"https://learn.microsoft.com/en-us/windows-server/security/kerberos/kerberos-authentication-overview"}
  ],
"py-data-model": [
    { t: "Python docs: Data model", u: "https://docs.python.org/3/reference/datamodel.html" },
    { t: "Python wiki: TimeComplexity", u: "https://wiki.python.org/moin/TimeComplexity" },
    { t: "Python docs: copy — Shallow and deep copy operations", u: "https://docs.python.org/3/library/copy.html" }
  ],
  "py-iterators-generators-decorators": [
    { t: "Python docs: Functional Programming HOWTO (iterators and generators)", u: "https://docs.python.org/3/howto/functional.html" },
    { t: "Python docs: functools — wraps, lru_cache, cache", u: "https://docs.python.org/3/library/functools.html" },
    { t: "Python docs: contextlib — Utilities for with-statement contexts", u: "https://docs.python.org/3/library/contextlib.html" }
  ],
  "py-typing-validation": [
    { t: "Python docs: typing — Support for type hints", u: "https://docs.python.org/3/library/typing.html" },
    { t: "Pydantic docs: Models", u: "https://docs.pydantic.dev/latest/concepts/models/" },
    { t: "mypy docs: Using mypy with an existing codebase", u: "https://mypy.readthedocs.io/en/stable/existing_code.html" }
  ],
  "py-packaging-envs": [
    { t: "Python Packaging User Guide: Writing your pyproject.toml", u: "https://packaging.python.org/en/latest/guides/writing-pyproject-toml/" },
    { t: "uv docs: Using uv in Docker", u: "https://docs.astral.sh/uv/guides/integration/docker/" },
    { t: "Python Packaging User Guide: Platform compatibility tags", u: "https://packaging.python.org/en/latest/specifications/platform-compatibility-tags/" }
  ],
  "py-stdlib-for-infra": [
    { t: "Python docs: subprocess — Subprocess management", u: "https://docs.python.org/3/library/subprocess.html" },
    { t: "Python docs: Logging HOWTO", u: "https://docs.python.org/3/howto/logging.html" },
    { t: "Python docs: signal — Set handlers for asynchronous events", u: "https://docs.python.org/3/library/signal.html" }
  ],
"py-gil-free-threading": [
    { t: "Python HOWTO: Python support for free threading", u: "https://docs.python.org/3/howto/free-threading-python.html" },
    { t: "PEP 703 – Making the Global Interpreter Lock Optional in CPython", u: "https://peps.python.org/pep-0703/" },
    { t: "Python docs: multiprocessing — Contexts and start methods", u: "https://docs.python.org/3/library/multiprocessing.html#contexts-and-start-methods" }
  ],
  "py-asyncio-deep": [
    { t: "Python docs: asyncio — Coroutines and Tasks", u: "https://docs.python.org/3/library/asyncio-task.html" },
    { t: "Python docs: Developing with asyncio (debug mode, blocking code)", u: "https://docs.python.org/3/library/asyncio-dev.html" },
    { t: "PEP 654 – Exception Groups and except*", u: "https://peps.python.org/pep-0654/" }
  ],
  "py-performance-memory": [
    { t: "Python docs: tracemalloc — Trace memory allocations", u: "https://docs.python.org/3/library/tracemalloc.html" },
    { t: "Python docs: gc — Garbage Collector interface", u: "https://docs.python.org/3/library/gc.html" },
    { t: "py-spy: Sampling profiler for Python programs", u: "https://github.com/benfred/py-spy" }
  ],
  "py-production-services": [
    { t: "Gunicorn docs: Settings", u: "https://gunicorn.org/reference/settings/" },
    { t: "Celery docs: Optimizing (prefetch limits, acks_late)", u: "https://docs.celeryq.dev/en/stable/userguide/optimizing.html" },
    { t: "Kubernetes docs: Container Lifecycle Hooks", u: "https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/" }
  ],
  "py-interview-toolkit": [
    { t: "Python docs: collections — Container datatypes", u: "https://docs.python.org/3/library/collections.html" },
    { t: "Python docs: heapq — Heap queue algorithm", u: "https://docs.python.org/3/library/heapq.html" },
    { t: "Python Wiki: TimeComplexity", u: "https://wiki.python.org/moin/TimeComplexity" }
  ],
"sd-low-level-design": [
    { t: "Python docs: abc — Abstract Base Classes", u: "https://docs.python.org/3/library/abc.html" },
    { t: "Python docs: collections — OrderedDict", u: "https://docs.python.org/3/library/collections.html#collections.OrderedDict" },
    { t: "PostgreSQL docs: SELECT — The Locking Clause (FOR UPDATE, SKIP LOCKED)", u: "https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE" }
  ],
  "sd-replication-topologies": [
    { t: "PostgreSQL docs: Synchronous Replication", u: "https://www.postgresql.org/docs/current/warm-standby.html#SYNCHRONOUS-REPLICATION" },
    { t: "Apache Cassandra docs: Hints", u: "https://cassandra.apache.org/doc/latest/cassandra/managing/operating/hints.html" },
    { t: "USENIX ATC 2022: Amazon DynamoDB — A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service", u: "https://www.usenix.org/conference/atc22/presentation/elhemali" }
  ],
  "sd-geospatial-indexing": [
    { t: "Redis docs: GEOSEARCH", u: "https://redis.io/docs/latest/commands/geosearch/" },
    { t: "PostGIS docs: ST_DWithin", u: "https://postgis.net/docs/ST_DWithin.html" },
    { t: "H3 docs: Tables of Cell Statistics Across Resolutions", u: "https://h3geo.org/docs/core-library/restable/" }
  ],
  "sd-interview-deep-dives": [
    { t: "Google SRE Book: Addressing Cascading Failures", u: "https://sre.google/sre-book/addressing-cascading-failures/" },
    { t: "AWS Well-Architected Framework: Reliability Pillar", u: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html" }
  ],
  "sd-counters-and-hot-keys": [
    { t: "Redis docs: HyperLogLog", u: "https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/" },
    { t: "Firebase docs: Distributed counters (Cloud Firestore)", u: "https://firebase.google.com/docs/firestore/solutions/counters" },
    { t: "Amazon DynamoDB docs: Using write sharding to distribute workloads evenly", u: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html" }
  ],
  "iso-0-map": [
    { t: "NIST SP 800-207, Zero Trust Architecture", u: "https://csrc.nist.gov/pubs/sp/800/207/final" },
    { t: "Security best practices for your VPC - Amazon VPC", u: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-best-practices.html" },
    { t: "Architecture strategies for networking and connectivity - Azure Well-Architected Framework", u: "https://learn.microsoft.com/en-us/azure/well-architected/security/networking" }
  ],
  "iso-1-l2": [
    { t: "RFC 7348 - Virtual eXtensible Local Area Network (VXLAN)", u: "https://datatracker.ietf.org/doc/html/rfc7348" },
    { t: "RFC 5517 - Cisco Systems' Private VLANs", u: "https://datatracker.ietf.org/doc/html/rfc5517" },
    { t: "Cilium docs: Routing (encapsulation and native routing)", u: "https://docs.cilium.io/en/stable/network/concepts/routing/" }
  ],
  "iso-2-l3-subnets-routing": [
    { t: "Configure route tables - Amazon VPC", u: "https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html" },
    { t: "NAT gateways - Amazon VPC", u: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html" },
    { t: "What is AWS Transit Gateway for Amazon VPC?", u: "https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html" }
  ],
  "iso-3-l4-firewalls": [
    { t: "Control traffic to your AWS resources using security groups", u: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html" },
    { t: "Control subnet traffic with network access control lists", u: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html" },
    { t: "Azure network security groups overview", u: "https://learn.microsoft.com/en-us/azure/virtual-network/network-security-groups-overview" }
  ],
  "net-policy-vs-firewalls": [
    { t: "Kubernetes docs: Network Policies", u: "https://kubernetes.io/docs/concepts/services-networking/network-policies/" },
    { t: "AWS docs: Infrastructure security in Amazon VPC (security groups and network ACLs)", u: "https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html" },
    { t: "Amazon EKS docs: Assign security groups to individual Pods", u: "https://docs.aws.amazon.com/eks/latest/userguide/security-groups-for-pods.html" }
  ],
  "iso-4-k8s-networkpolicy": [
    { t: "Kubernetes docs: Network Policies", u: "https://kubernetes.io/docs/concepts/services-networking/network-policies/" },
    { t: "Cilium docs: Layer 7 Policies", u: "https://docs.cilium.io/en/stable/security/policy/layer7/" },
    { t: "Calico docs: Enable a default deny policy for Kubernetes pods", u: "https://docs.tigera.io/calico/latest/network-policy/get-started/kubernetes-default-deny" }
  ],
  "iso-5-private-access": [
    { t: "What is AWS PrivateLink?", u: "https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html" },
    { t: "What is a private endpoint? - Azure Private Link", u: "https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-overview" },
    { t: "Azure Private Endpoint private DNS zone values", u: "https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-dns" }
  ],
  "iso-6-l7-and-identity": [
    { t: "Istio / Authorization Policy", u: "https://istio.io/latest/docs/reference/config/security/authorization-policy/" },
    { t: "SPIFFE Overview", u: "https://spiffe.io/docs/latest/spiffe-about/overview/" },
    { t: "Identity-Aware Proxy overview - Google Cloud", u: "https://cloud.google.com/iap/docs/concepts-overview" }
  ],
  "iso-7-egress": [
    { t: "What is AWS Network Firewall?", u: "https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html" },
    { t: "Using DNS Firewall to filter outbound DNS traffic - Amazon Route 53", u: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver-dns-firewall.html" },
    { t: "Use the Instance Metadata Service to access instance metadata - Amazon EC2", u: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html" }
  ],
  "iso-8-prove-it": [
    { t: "What is Reachability Analyzer? - Amazon VPC", u: "https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html" },
    { t: "What is Network Access Analyzer? - Amazon VPC", u: "https://docs.aws.amazon.com/vpc/latest/network-access-analyzer/what-is-network-access-analyzer.html" },
    { t: "Azure Network Watcher overview", u: "https://learn.microsoft.com/en-us/azure/network-watcher/network-watcher-overview" }
  ],
  "dns-records-resolution-lab": [
    { t: "BIND 9 Manual Pages: dig - DNS lookup utility", u: "https://bind9.readthedocs.io/en/latest/manpages.html" },
    { t: "RFC 2308: Negative Caching of DNS Queries (DNS NCACHE)", u: "https://www.rfc-editor.org/rfc/rfc2308" },
    { t: "RFC 9460: Service Binding and Parameter Specification via the DNS (SVCB and HTTPS Resource Records)", u: "https://www.rfc-editor.org/rfc/rfc9460" }
  ],
  "traffic-managers-compared": [
    { t: "Amazon Route 53: Choosing a routing policy", u: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html" },
    { t: "Azure Traffic Manager: Traffic Manager Routing Methods", u: "https://learn.microsoft.com/en-us/azure/traffic-manager/traffic-manager-routing-methods" },
    { t: "Cloud DNS: Routing policies overview", u: "https://docs.cloud.google.com/dns/docs/routing-policies-overview" }
  ],
  "dns-failover-in-practice": [
    { t: "Amazon Route 53: How Amazon Route 53 determines whether a health check is healthy", u: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html" },
    { t: "Azure Traffic Manager endpoint monitoring", u: "https://learn.microsoft.com/en-us/azure/traffic-manager/traffic-manager-monitoring" },
    { t: "RFC 8767: Serving Stale Data to Improve DNS Resiliency", u: "https://www.rfc-editor.org/rfc/rfc8767" }
  ],
  "js-language-core": [
    { t: "MDN: Closures", u: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures" },
    { t: "MDN: Inheritance and the prototype chain", u: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain" },
    { t: "MDN: JavaScript modules", u: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules" }
  ],
  "js-runtime-browser": [
    { t: "MDN: In depth: Microtasks and the JavaScript runtime environment", u: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth" },
    { t: "web.dev: Optimize long tasks", u: "https://web.dev/articles/optimize-long-tasks" },
    { t: "web.dev: Web Vitals", u: "https://web.dev/articles/vitals" }
  ],
  "js-whats-new": [
    { t: "TC39: Finished Proposals", u: "https://github.com/tc39/proposals/blob/main/finished-proposals.md" },
    { t: "The TC39 Process", u: "https://tc39.es/process-document/" },
    { t: "ECMAScript® 2026 Language Specification", u: "https://tc39.es/ecma262/2026/" }
  ],
  "react-deep": [
    { t: "React: You Might Not Need an Effect", u: "https://react.dev/learn/you-might-not-need-an-effect" },
    { t: "React v19", u: "https://react.dev/blog/2024/12/05/react-19" },
    { t: "React: Server Components", u: "https://react.dev/reference/rsc/server-components" }
  ],
  "angular-deep": [
    { t: "Angular: Signals overview", u: "https://angular.dev/guide/signals" },
    { t: "Angular: Zoneless", u: "https://angular.dev/guide/zoneless" },
    { t: "Angular: Versioning and releases", u: "https://angular.dev/reference/releases" }
  ],
  "frontend-production": [
    { t: "MDN: Content Security Policy (CSP)", u: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP" },
    { t: "MDN: Cache-Control header", u: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control" },
    { t: "Vite: Env Variables and Modes", u: "https://vite.dev/guide/env-and-mode" }
  ],
  "media-upload-vs-download": [
    { t: "Amazon S3: Uploading and copying objects using multipart upload", u: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html" },
    { t: "tus: Resumable upload protocol 1.0.x", u: "https://tus.io/protocols/resumable-upload" },
    { t: "Google Cloud Storage: Resumable uploads", u: "https://cloud.google.com/storage/docs/resumable-uploads" }
  ],
  "media-video-basics": [
    { t: "ffmpeg Documentation", u: "https://ffmpeg.org/ffmpeg.html" },
    { t: "FFmpeg Wiki: Encode/H.264", u: "https://trac.ffmpeg.org/wiki/Encode/H.264" },
    { t: "MDN: Web video codec guide", u: "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Video_codecs" }
  ],
  "media-vod-streaming": [
    { t: "RFC 8216: HTTP Live Streaming", u: "https://www.rfc-editor.org/rfc/rfc8216" },
    { t: "Apple: HLS Authoring Specification for Apple Devices", u: "https://developer.apple.com/documentation/http-live-streaming/hls-authoring-specification-for-apple-devices" },
    { t: "hls.js API documentation", u: "https://github.com/video-dev/hls.js/blob/master/docs/API.md" }
  ],
  "media-live-sync": [
    { t: "Apple: Enabling Low-Latency HTTP Live Streaming (HLS)", u: "https://developer.apple.com/documentation/http-live-streaming/enabling-low-latency-http-live-streaming-hls" },
    { t: "RFC 9725: WebRTC-HTTP Ingestion Protocol (WHIP)", u: "https://www.rfc-editor.org/rfc/rfc9725" },
    { t: "Icecast Documentation", u: "https://icecast.org/docs/" }
  ],
  "media-playback-tracking": [
    { t: "MDN: Navigator.sendBeacon()", u: "https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon" },
    { t: "MDN: Document visibilitychange event", u: "https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event" },
    { t: "MDN: HTMLMediaElement timeupdate event", u: "https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/timeupdate_event" }
  ],
  "terraform-step-by-step": [
    { t: "Import resources overview | Terraform", u: "https://developer.hashicorp.com/terraform/language/import" },
    { t: "Refactor modules | Terraform", u: "https://developer.hashicorp.com/terraform/language/modules/develop/refactoring" },
    { t: "Tests - Configuration Language | Terraform", u: "https://developer.hashicorp.com/terraform/language/tests" }
  ],
  "bicep-deep": [
    { t: "Create and deploy Azure deployment stacks in Bicep", u: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deployment-stacks" },
    { t: "Create a parameters file for Bicep deployment", u: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/parameter-files" },
    { t: "Azure Verified Modules", u: "https://azure.github.io/Azure-Verified-Modules/" }
  ],
  "llmops-step-by-step": [
    { t: "OpenTelemetry GenAI Semantic Conventions (repository)", u: "https://github.com/open-telemetry/semantic-conventions-genai" },
    { t: "Google SRE Workbook: Canarying Releases", u: "https://sre.google/workbook/canarying-releases/" },
    { t: "OWASP Top 10 for LLM Applications", u: "https://genai.owasp.org/top-10-for-llm-applications-2026/" }
  ],
  "oncall-with-ai": [
    { t: "Model Context Protocol: Security Best Practices", u: "https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices" },
    { t: "Google SRE Book: Postmortem Culture", u: "https://sre.google/sre-book/postmortem-culture/" },
    { t: "OWASP Top 10 for LLM Applications", u: "https://genai.owasp.org/top-10-for-llm-applications-2026/" }
  ],
  "k8s-with-ai": [
    { t: "k8sgpt (GitHub)", u: "https://github.com/k8sgpt-ai/k8sgpt" },
    { t: "Kubernetes MCP Server (GitHub)", u: "https://github.com/containers/kubernetes-mcp-server" },
    { t: "Using RBAC Authorization | Kubernetes", u: "https://kubernetes.io/docs/reference/access-authn-authz/rbac/" }
  ],
  "mind-debugging-method": [
    { t: "Google SRE Book: Effective Troubleshooting", u: "https://sre.google/sre-book/effective-troubleshooting/" },
    { t: "Git: git-bisect documentation", u: "https://git-scm.com/docs/git-bisect" },
    { t: "Brendan Gregg: Performance Analysis Methodology", u: "https://www.brendangregg.com/methodology.html" }
  ],
  "mind-debugging-toolbox": [
    { t: "curl man page", u: "https://curl.se/docs/manpage.html" },
    { t: "Kubernetes docs: Debug Running Pods", u: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/" },
    { t: "TCPDUMP man page", u: "https://www.tcpdump.org/manpages/tcpdump.1.html" }
  ],
  "mind-monitoring-that-works": [
    { t: "Google SRE Workbook: Alerting on SLOs", u: "https://sre.google/workbook/alerting-on-slos/" },
    { t: "Google SRE Book: Monitoring Distributed Systems", u: "https://sre.google/sre-book/monitoring-distributed-systems/" },
    { t: "Prometheus docs: Alerting best practices", u: "https://prometheus.io/docs/practices/alerting/" }
  ],
  "mind-k8s-expert-secrets": [
    { t: "Kubernetes docs: Pod Lifecycle (termination of Pods)", u: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/" },
    { t: "Kubernetes docs: Pod Topology Spread Constraints", u: "https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/" },
    { t: "Kubernetes docs: DNS for Services and Pods", u: "https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/" }
  ],
  "mind-expert-thinking": [
    { t: "Google SRE Book: Managing Incidents", u: "https://sre.google/sre-book/managing-incidents/" },
    { t: "AWS Well-Architected Reliability Pillar: Use fault isolation to protect your workload", u: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/use-fault-isolation-to-protect-your-workload.html" },
    { t: "Google SRE Book: Postmortem Culture: Learning from Failure", u: "https://sre.google/sre-book/postmortem-culture/" }
  ],
  "mind-learning-like-expert": [
    { t: "Google SRE Book: Accelerating SREs to On-Call and Beyond", u: "https://sre.google/sre-book/accelerating-sre-on-call/" },
    { t: "AWS Well-Architected: Conduct game days regularly", u: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_testing_resiliency_game_days_resiliency.html" },
    { t: "Google SRE Workbook: Postmortem Culture", u: "https://sre.google/workbook/postmortem-culture/" }
  ],
  "sec-detection-platform": [
    { t: "OCSF: Open Cybersecurity Schema Framework (schema browser)", u: "https://schema.ocsf.io/" },
    { t: "Sigma docs: Rules", u: "https://sigmahq.io/docs/basics/rules.html" },
    { t: "Apache Flink docs: Checkpointing", u: "https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/fault-tolerance/checkpointing/" }
  ],
  "compute-vm-vs-k8s-vs-serverless": [
    { t: "AWS Lambda pricing", u: "https://aws.amazon.com/lambda/pricing/" },
    { t: "Lambda quotas (timeout, payload, memory)", u: "https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html" },
    { t: "Cloud Run: concurrency", u: "https://cloud.google.com/run/docs/about-concurrency" }
  ],
  "agents-how-llms-work": [
    { t: "Hugging Face LLM Course: How do Transformers work?", u: "https://huggingface.co/learn/llm-course/chapter1/4" },
    { t: "Hugging Face Transformers: Tokenization algorithms", u: "https://huggingface.co/docs/transformers/tokenizer_summary" },
    { t: "Hugging Face Hub: GGUF", u: "https://huggingface.co/docs/hub/gguf" }
  ],
  "agents-sampling-temperature": [
    { t: "Holtzman et al.: The Curious Case of Neural Text Degeneration (nucleus sampling)", u: "https://arxiv.org/abs/1904.09751" },
    { t: "Hugging Face Transformers: Generation (GenerationConfig: temperature, top_k, top_p, min_p)", u: "https://huggingface.co/docs/transformers/main_classes/text_generation" },
    { t: "Claude API docs: Thinking (sampling parameters)", u: "https://platform.claude.com/docs/en/build-with-claude/thinking" }
  ],
  "agents-open-weights-local": [
    { t: "Ollama docs: Modelfile reference", u: "https://docs.ollama.com/modelfile" },
    { t: "llama.cpp: llama-server README", u: "https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md" },
    { t: "vLLM docs: OpenAI-Compatible Server", u: "https://docs.vllm.ai/en/latest/serving/online_serving/openai_compatible_server/" }
  ],
  "agents-prompting-by-example": [
    { t: "Anthropic docs: Prompting best practices", u: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices" },
    { t: "OpenAI docs: Structured Outputs", u: "https://developers.openai.com/api/docs/guides/structured-outputs" },
    { t: "Ollama docs: Structured outputs", u: "https://docs.ollama.com/capabilities/structured-outputs" }
  ],
  "agents-what-is-an-agent": [
    { t: "Anthropic: Building effective agents", u: "https://www.anthropic.com/engineering/building-effective-agents" },
    { t: "Anthropic docs: Tool use with Claude", u: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview" },
    { t: "Model Context Protocol: What is MCP?", u: "https://modelcontextprotocol.io/docs/getting-started/intro" }
  ],
  "agents-build-custom-bot": [
    { t: "Slack docs: Events API", u: "https://docs.slack.dev/apis/events-api/" },
    { t: "Telegram Bot API", u: "https://core.telegram.org/bots/api" },
    { t: "OpenAI Help: Creating and editing GPTs", u: "https://help.openai.com/en/articles/8554397-creating-a-gpt" }
  ],
  "agents-personal-assistant": [
    { t: "Gmail API: Choose Gmail API scopes", u: "https://developers.google.com/workspace/gmail/api/auth/scopes" },
    { t: "Google Calendar API: Choose scopes", u: "https://developers.google.com/workspace/calendar/api/auth" },
    { t: "OWASP Top 10 for LLM Applications 2026", u: "https://genai.owasp.org/top-10-for-llm-applications-2026/" }
  ],
  "agents-managing-agents": [
    { t: "AGENTS.md", u: "https://agents.md/" },
    { t: "Claude Code docs: Subagents", u: "https://code.claude.com/docs/en/sub-agents" },
    { t: "Git documentation: git-worktree", u: "https://git-scm.com/docs/git-worktree" }
  ],
  "agents-context-memory": [
    { t: "Claude API docs: Prompt caching", u: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching" },
    { t: "OpenAI API docs: Prompt caching", u: "https://developers.openai.com/api/docs/guides/prompt-caching" },
    { t: "Lost in the Middle: How Language Models Use Long Contexts (Liu et al.)", u: "https://arxiv.org/abs/2307.03172" }
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "azure-iot-hub-vs-event-hubs-vs-event-grid": [
    {"t":"Azure docs: Compare Azure messaging services (Event Grid, Event Hubs, Service Bus)","u":"https://learn.microsoft.com/en-us/azure/service-bus-messaging/compare-messaging-services"},
    {"t":"Azure IoT Hub: Choose the right IoT Hub tier and size","u":"https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-scaling"},
    {"t":"Azure Event Hubs: Quotas and limits","u":"https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-quotas"}
  ],
  "confusing-pairs-cheatsheet": [
    {"t":"The Go Blog: Concurrency is not parallelism","u":"https://go.dev/blog/waza-talk"},
    {"t":"Google SRE book: Service Level Objectives","u":"https://sre.google/sre-book/service-level-objectives/"},
    {"t":"AWS Well-Architected Reliability Pillar: Disaster recovery objectives (RTO and RPO)","u":"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/disaster-recovery-dr-objectives.html"}
  ],
  "db-native-queues-service-broker": [
    {"t":"Microsoft Learn: SQL Server Service Broker","u":"https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/sql-server-service-broker"},
    {"t":"PostgreSQL docs: SELECT, The Locking Clause","u":"https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE"},
    {"t":"PostgreSQL docs: NOTIFY","u":"https://www.postgresql.org/docs/current/sql-notify.html"}
  ],
  "db-workers-threads-pools": [
    {"t":"PostgreSQL docs: Resource Consumption (connections, workers, parallel query, I/O)","u":"https://www.postgresql.org/docs/current/runtime-config-resource.html"},
    {"t":"Microsoft Learn: Server configuration: max worker threads","u":"https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/configure-the-max-worker-threads-server-configuration-option"},
    {"t":"Microsoft Learn: Thread and task architecture guide","u":"https://learn.microsoft.com/en-us/sql/relational-databases/thread-and-task-architecture-guide"}
  ],
  "perf-throughput-capacity-latency": [
    {"t":"Google SRE Book: Handling Overload","u":"https://sre.google/sre-book/handling-overload/"},
    {"t":"Google SRE Book: Addressing Cascading Failures","u":"https://sre.google/sre-book/addressing-cascading-failures/"},
    {"t":"AWS Well-Architected Framework: Performance Efficiency Pillar","u":"https://docs.aws.amazon.com/wellarchitected/latest/performance-efficiency-pillar/welcome.html"}
  ]
});
INFRA.refs["aks-ingress-egress-ips"] = [
  {"t":"Microsoft Learn: Customize cluster egress with outbound types in AKS","u":"https://learn.microsoft.com/en-us/azure/aks/egress-outboundtype"},
  {"t":"Microsoft Learn: Use a static public IP address and DNS label with the AKS load balancer","u":"https://learn.microsoft.com/en-us/azure/aks/static-ip"},
  {"t":"Microsoft Learn: Configure Static Egress Gateway in AKS","u":"https://learn.microsoft.com/en-us/azure/aks/configure-static-egress-gateway"}
];
INFRA.refs["cloud-cross-tenant"] = [
  {"t":"Azure Lighthouse: Cross-tenant management experiences","u":"https://learn.microsoft.com/en-us/azure/lighthouse/concepts/cross-tenant-management-experience"},
  {"t":"Microsoft identity platform: Admin consent protocols","u":"https://learn.microsoft.com/en-us/entra/identity-platform/v2-admin-consent"},
  {"t":"AWS IAM User Guide: The confused deputy problem","u":"https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html"},
  {"t":"Multitenant organization capabilities in Microsoft Entra ID","u":"https://learn.microsoft.com/en-us/entra/identity/multi-tenant-organizations/overview"}
];
INFRA.refs["saas-private-connectivity"] = [
  {"t":"AWS PrivateLink: Share your services through AWS PrivateLink","u":"https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-share-your-services.html"},
  {"t":"Elastic Load Balancing: Network Load Balancer target group attributes (Proxy protocol)","u":"https://docs.aws.amazon.com/elasticloadbalancing/latest/network/edit-target-group-attributes.html"},
  {"t":"What is Azure Private Link service?","u":"https://learn.microsoft.com/en-us/azure/private-link/private-link-service-overview"},
  {"t":"Google Cloud: About published services (Private Service Connect)","u":"https://docs.cloud.google.com/vpc/docs/about-vpc-hosted-services"}
];
INFRA.refs["azure-hybrid-onprem"] = [
  {"t":"Azure VPN Gateway: About gateway SKUs","u":"https://learn.microsoft.com/en-us/azure/vpn-gateway/about-gateway-skus"},
  {"t":"Azure ExpressRoute FAQ","u":"https://learn.microsoft.com/en-us/azure/expressroute/expressroute-faqs"},
  {"t":"Azure DNS Private Resolver: Resolve Azure and on-premises domains","u":"https://learn.microsoft.com/en-us/azure/dns/private-resolver-hybrid-dns"},
  {"t":"Configure ExpressRoute and S2S VPN coexisting connections","u":"https://learn.microsoft.com/en-us/azure/expressroute/expressroute-howto-coexist-resource-manager"}
];
INFRA.refs["k8s-taints-deep"] = [
  {"t":"Kubernetes docs: Taints and Tolerations","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/"},
  {"t":"Kubernetes docs: Pod Priority and Preemption","u":"https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/"},
  {"t":"kubernetes-sigs/descheduler","u":"https://github.com/kubernetes-sigs/descheduler"},
  {"t":"AKS docs: Add an Azure Spot node pool","u":"https://learn.microsoft.com/en-us/azure/aks/spot-node-pool"}
];
INFRA.refs["obs-landscape"] = [
  {"t":"Grafana Loki docs: Promtail agent (EOL notice)","u":"https://grafana.com/docs/loki/latest/send-data/promtail/"},
  {"t":"OpenTelemetry blog: OpenTelemetry Profiles Enters Public Alpha","u":"https://opentelemetry.io/blog/2026/profiles-alpha/"},
  {"t":"OpenTelemetry blog: OpenTelemetry eBPF Instrumentation reaches v1.0.0","u":"https://opentelemetry.io/blog/2026/obi-v1-release/"},
  {"t":"Jaeger: Download (v2 based on the OpenTelemetry Collector)","u":"https://www.jaegertracing.io/download/"}
];
INFRA.refs["k8s-tools-landscape"] = [
  {"t":"Ingress NGINX Retirement: What You Need to Know","u":"https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/"},
  {"t":"Gateway API","u":"https://gateway-api.sigs.k8s.io/"},
  {"t":"Kubernetes docs: Validating Admission Policy","u":"https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/"},
  {"t":"AKS: Overview of node auto-provisioning (NAP)","u":"https://learn.microsoft.com/en-us/azure/aks/node-auto-provisioning"}
];

// Dec 2026: SecOps, AI security, delivery quality, AI in production, planning & IaC
INFRA.refs = Object.assign(INFRA.refs || {}, {
    "sec-edr-deep": [
      { t: "Microsoft Defender for Endpoint overview", u: "https://learn.microsoft.com/en-us/defender-endpoint/microsoft-defender-endpoint" },
      { t: "CrowdStrike: Channel File 291 Incident Root Cause Analysis", u: "https://www.crowdstrike.com/wp-content/uploads/2024/08/Channel-File-291-Incident-Root-Cause-Analysis-08.06.2024.pdf" },
      { t: "Falco documentation", u: "https://falco.org/docs/" }
    ],
    "sec-soc-operations": [
      { t: "NIST SP 800-61 Rev. 3: Incident Response Recommendations and Considerations for Cybersecurity Risk Management", u: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r3.pdf" },
      { t: "Microsoft Sentinel: automation in Microsoft Sentinel (SOAR)", u: "https://learn.microsoft.com/en-us/azure/sentinel/automation/automation" },
      { t: "What is Microsoft Sentinel?", u: "https://learn.microsoft.com/en-us/azure/sentinel/overview" }
    ],
    "sec-detection-engineering": [
      { t: "MITRE ATT&CK", u: "https://attack.mitre.org/" },
      { t: "Sigma: rules basics", u: "https://sigmahq.io/docs/basics/rules.html" },
      { t: "Atomic Red Team (Red Canary)", u: "https://github.com/redcanaryco/atomic-red-team" }
    ],
    "sec-vuln-management": [
      { t: "FIRST: CVSS v4.0 Specification Document", u: "https://www.first.org/cvss/v4.0/specification-document" },
      { t: "FIRST: Exploit Prediction Scoring System (EPSS)", u: "https://www.first.org/epss/" },
      { t: "NIST SP 800-40 Rev. 4: Guide to Enterprise Patch Management Planning", u: "https://csrc.nist.gov/pubs/sp/800/40/r4/final" }
    ],
    "ops-noc-soc-sre": [
      { t: "Google SRE book: Introduction", u: "https://sre.google/sre-book/introduction/" },
      { t: "Google SRE book: Managing Incidents", u: "https://sre.google/sre-book/managing-incidents/" },
      { t: "NIST SP 800-61 Rev. 3: Incident Response Recommendations", u: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r3.pdf" }
    ],

    "aisec-threat-model": [
      { t: "OWASP Top 10 for LLM Applications 2026", u: "https://genai.owasp.org/top-10-for-llm-applications-2026/" },
      { t: "MITRE ATLAS (Adversarial Threat Landscape for AI Systems)", u: "https://atlas.mitre.org/" },
      { t: "OWASP GenAI: Agentic AI - Threats and Mitigations", u: "https://genai.owasp.org/resource/agentic-ai-threats-and-mitigations/" }
    ],
    "aisec-model-supply-chain": [
      { t: "Hugging Face Hub docs: Pickle Scanning", u: "https://huggingface.co/docs/hub/security-pickle" },
      { t: "Sigstore model-transparency (OpenSSF Model Signing)", u: "https://github.com/sigstore/model-transparency" },
      { t: "CycloneDX: Machine Learning Bill of Materials (ML-BOM)", u: "https://cyclonedx.org/capabilities/mlbom/" }
    ],
    "aisec-hidden-text": [
      { t: "OWASP Gen AI Security: LLM01 Prompt Injection", u: "https://genai.owasp.org/llmrisk/llm01-prompt-injection/" },
      { t: "AWS Security Blog: Defending LLM applications against Unicode character smuggling", u: "https://aws.amazon.com/blogs/security/defending-llm-applications-against-unicode-character-smuggling/" },
      { t: "Unicode UTS #39: Unicode Security Mechanisms", u: "https://www.unicode.org/reports/tr39/" }
    ],
    "aisec-safe-document-intake": [
      { t: "Design Patterns for Securing LLM Agents against Prompt Injections (paper)", u: "https://arxiv.org/abs/2506.08837" },
      { t: "Microsoft Learn: Prompt Shields, user prompt and document attacks", u: "https://learn.microsoft.com/en-us/azure/ai-services/content-safety/concepts/jailbreak-detection" },
      { t: "The Attacker Moves Second: adaptive attacks against injection defenses (paper)", u: "https://arxiv.org/abs/2510.09023" }
    ],
    "aisec-red-teaming": [
      { t: "NVIDIA garak: LLM vulnerability scanner", u: "https://github.com/NVIDIA/garak" },
      { t: "Microsoft PyRIT (Python Risk Identification Tool)", u: "https://github.com/Azure/PyRIT" },
      { t: "promptfoo docs: LLM red teaming", u: "https://www.promptfoo.dev/docs/red-team/" }
    ],
    "ai-for-security": [
      { t: "Microsoft Learn: What is Microsoft Security Copilot?", u: "https://learn.microsoft.com/en-us/copilot/security/microsoft-security-copilot" },
      { t: "Microsoft Learn: Microsoft Security Copilot agents overview", u: "https://learn.microsoft.com/en-us/copilot/security/agents-overview" },
      { t: "Sigma Detection Format: Rules", u: "https://sigmahq.io/docs/basics/rules.html" }
    ],
    "aisec-governance": [
      { t: "NIST AI Risk Management Framework", u: "https://www.nist.gov/itl/ai-risk-management-framework" },
      { t: "NIST AI 600-1: AI RMF Generative Artificial Intelligence Profile", u: "https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence" },
      { t: "European Commission: AI Act (regulatory framework for AI)", u: "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai" }
    ],

    "regression-prevention": [
      { t: "Grafana k6 docs: Thresholds", u: "https://grafana.com/docs/k6/latest/using-k6/thresholds/" },
      { t: "Git documentation: git-bisect", u: "https://git-scm.com/docs/git-bisect" },
      { t: "Argo Rollouts: Analysis & Progressive Delivery", u: "https://argo-rollouts.readthedocs.io/en/stable/features/analysis/" }
    ],
    "backward-compat-deep": [
      { t: "Protocol Buffers: Proto Best Practices (dos and don'ts)", u: "https://protobuf.dev/programming-guides/dos-donts/" },
      { t: "Confluent docs: Schema Evolution and Compatibility", u: "https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html" },
      { t: "RFC 9745: The Deprecation HTTP Response Header Field", u: "https://www.rfc-editor.org/rfc/rfc9745.html" }
    ],
    "db-migrations-zero-downtime": [
      { t: "PostgreSQL docs: Explicit Locking", u: "https://www.postgresql.org/docs/current/explicit-locking.html" },
      { t: "PostgreSQL docs: ALTER TABLE", u: "https://www.postgresql.org/docs/current/sql-altertable.html" },
      { t: "MySQL 8.0 Reference: Online DDL Operations", u: "https://dev.mysql.com/doc/refman/8.0/en/innodb-online-ddl-operations.html" }
    ],
    "cicd-fast-reliable": [
      { t: "GitHub Docs: Managing a merge queue", u: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue" },
      { t: "GitLab Docs: Merge trains", u: "https://docs.gitlab.com/ci/pipelines/merge_trains/" },
      { t: "Docker Docs: Cache storage backends", u: "https://docs.docker.com/build/cache/backends/" }
    ],
    "cicd-platforms-compare": [
      { t: "Jenkins User Handbook: Pipeline Syntax", u: "https://www.jenkins.io/doc/book/pipeline/syntax/" },
      { t: "GitLab Docs: CI/CD YAML syntax reference", u: "https://docs.gitlab.com/ci/yaml/" },
      { t: "Azure Pipelines: Define approvals and checks", u: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals" }
    ],

    "ai-process-rollout": [
      { t: "METR: Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity", u: "https://arxiv.org/abs/2507.09089" },
      { t: "DORA's software delivery metrics: the four keys", u: "https://dora.dev/guides/dora-metrics-four-keys/" },
      { t: "AGENTS.md: a simple, open format for guiding coding agents", u: "https://agents.md/" }
    ],
    "ai-agents-in-ci": [
      { t: "GitHub Docs: Automatic token authentication (GITHUB_TOKEN permissions)", u: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication" },
      { t: "GitHub Docs: Security hardening for GitHub Actions", u: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions" },
      { t: "OWASP GenAI Security Project: LLM01 Prompt Injection", u: "https://genai.owasp.org/llmrisk/llm01-prompt-injection/" }
    ],
    "ai-prod-failure-modes": [
      { t: "Google SRE Book: Handling Overload", u: "https://sre.google/sre-book/handling-overload/" },
      { t: "Claude Docs: Rate limits", u: "https://docs.claude.com/en/api/rate-limits" },
      { t: "Claude Docs: Models overview (model IDs, snapshots and aliases)", u: "https://docs.claude.com/en/docs/about-claude/models/overview" }
    ],
    "agents-prod-operations": [
      { t: "OpenTelemetry: Semantic conventions for generative AI systems", u: "https://github.com/open-telemetry/semantic-conventions-genai" },
      { t: "Model Context Protocol specification: Authorization", u: "https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization" },
      { t: "OWASP Non-Human Identities Top 10", u: "https://owasp.org/www-project-non-human-identities-top-10/" }
    ],
    "agents-multi-agent-systems": [
      { t: "Agent2Agent (A2A) Protocol documentation", u: "https://a2a-protocol.org/latest/" },
      { t: "Anthropic Engineering: How we built our multi-agent research system", u: "https://www.anthropic.com/engineering/multi-agent-research-system" },
      { t: "Model Context Protocol specification", u: "https://modelcontextprotocol.io/specification/latest" }
    ],

    "measure-infra-platform": [
      { t: "Google SRE book: Monitoring Distributed Systems (the four golden signals)", u: "https://sre.google/sre-book/monitoring-distributed-systems/" },
      { t: "Google SRE book: Eliminating Toil", u: "https://sre.google/sre-book/eliminating-toil/" },
      { t: "FinOps Foundation: Unit Economics capability", u: "https://www.finops.org/framework/capabilities/unit-economics/" }
    ],
    "plan-infra-roadmap": [
      { t: "Microsoft Cloud Adoption Framework: Plan", u: "https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/plan/" },
      { t: "Google SRE book: Introduction (demand forecasting and capacity planning)", u: "https://sre.google/sre-book/introduction/" },
      { t: "Architectural Decision Records (ADR)", u: "https://adr.github.io/" }
    ],
    "isolation-tests-as-code": [
      { t: "Kubernetes docs: Network Policies", u: "https://kubernetes.io/docs/concepts/services-networking/network-policies/" },
      { t: "kubernetes-sigs/network-policy-api: Policy Assistant", u: "https://github.com/kubernetes-sigs/network-policy-api/tree/main/cmd/policy-assistant" },
      { t: "AWS: Getting started with Reachability Analyzer using the AWS CLI", u: "https://docs.aws.amazon.com/vpc/latest/reachability/getting-started-cli.html" }
    ],
    "arm-templates-deep": [
      { t: "Azure Resource Manager: Template structure and syntax", u: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/syntax" },
      { t: "Azure Resource Manager: Deployment modes", u: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/deployment-modes" },
      { t: "Azure Resource Manager: Create and deploy template specs", u: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/template-specs" }
    ],
    "iac-native-tools-compare": [
      { t: "AWS CloudFormation: Update stacks using change sets", u: "https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html" },
      { t: "Google Cloud: Infrastructure Manager overview", u: "https://cloud.google.com/infrastructure-manager/docs/overview" },
      { t: "Google Cloud: Deployment Manager deprecation", u: "https://cloud.google.com/deployment-manager/docs/deprecations" }
    ],

});

// Dec 2026: static hosting (GitHub Pages, Cloudflare Pages, hosts compared), Cloudflare R2 and Workers
INFRA.refs = Object.assign(INFRA.refs || {}, {
    "gh-pages-deep": [
      { t: "GitHub Docs: Using custom workflows with GitHub Pages", u: "https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages" },
      { t: "GitHub Docs: Managing a custom domain for your GitHub Pages site", u: "https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site" },
      { t: "GitHub Docs: GitHub Pages limits", u: "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits" }
    ],
    "cloudflare-pages-deep": [
      { t: "Cloudflare Workers docs: Migrate from Pages to Workers", u: "https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/" },
      { t: "Cloudflare Pages docs: Headers", u: "https://developers.cloudflare.com/pages/configuration/headers/" },
      { t: "Cloudflare Pages docs: Limits", u: "https://developers.cloudflare.com/pages/platform/limits/" }
    ],
    "static-platforms-compare": [
      { t: "Cloudflare Workers docs: Static assets billing and limitations", u: "https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/" },
      { t: "Vercel docs: Hobby plan", u: "https://vercel.com/docs/plans/hobby" },
      { t: "Microsoft Learn: Azure Static Web Apps hosting plans", u: "https://learn.microsoft.com/en-us/azure/static-web-apps/plans" }
    ],

  "cloudflare-r2-deep": [
    { t: "Cloudflare R2: S3 API compatibility", u: "https://developers.cloudflare.com/r2/api/s3/api/" },
    { t: "Cloudflare R2: Pricing", u: "https://developers.cloudflare.com/r2/pricing/" },
    { t: "Cloudflare R2: Public buckets", u: "https://developers.cloudflare.com/r2/buckets/public-buckets/" }
  ],
  "cloudflare-workers-edge-stack": [
    { t: "Cloudflare Workers: Limits", u: "https://developers.cloudflare.com/workers/platform/limits/" },
    { t: "Workers KV: How KV works", u: "https://developers.cloudflare.com/kv/concepts/how-kv-works/" },
    { t: "Cloudflare D1: Global read replication", u: "https://developers.cloudflare.com/d1/best-practices/read-replication/" }
  ],

});

INFRA.refs = Object.assign(INFRA.refs || {}, {
    "cloudflare-front-door": [
      { t: "Cloudflare docs: SSL/TLS encryption modes", u: "https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/" },
      { t: "Cloudflare docs: Proxy status (proxied vs DNS-only records)", u: "https://developers.cloudflare.com/dns/proxy-status/" },
      { t: "Cloudflare docs: Default cache behavior", u: "https://developers.cloudflare.com/cache/concepts/default-cache-behavior/" }
    ],
    "cloudflare-tunnel-access": [
      { t: "Cloudflare docs: Cloudflare Tunnel", u: "https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/" },
      { t: "Cloudflare docs: Validate the Access JWT", u: "https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/" },
      { t: "Cloudflare docs: Service tokens", u: "https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/" }
    ],
    "netlify-deep": [
      { t: "Netlify Docs: File-based configuration (netlify.toml)", u: "https://docs.netlify.com/build/configure-builds/file-based-configuration/" },
      { t: "Netlify Docs: Redirects and rewrites", u: "https://docs.netlify.com/manage/routing/redirects/overview/" },
      { t: "Netlify Docs: Credit-based pricing plans", u: "https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/" }
    ],
    "vercel-deep": [
      { t: "Vercel Docs: Static configuration with vercel.json", u: "https://vercel.com/docs/project-configuration/vercel-json" },
      { t: "Vercel Docs: Performing an Instant Rollback on a Deployment", u: "https://vercel.com/docs/instant-rollback" },
      { t: "Vercel Docs: Vercel Functions Limits", u: "https://vercel.com/docs/functions/limitations" }
    ],
    "azure-static-web-apps-deep": [
      { t: "Microsoft Learn: Configure Azure Static Web Apps (staticwebapp.config.json)", u: "https://learn.microsoft.com/en-us/azure/static-web-apps/configuration" },
      { t: "Microsoft Learn: Azure Static Web Apps hosting plans", u: "https://learn.microsoft.com/en-us/azure/static-web-apps/plans" },
      { t: "Microsoft Learn: Build configuration for Azure Static Web Apps", u: "https://learn.microsoft.com/en-us/azure/static-web-apps/build-configuration" }
    ],
    "s3-cloudfront-static-site": [
      { t: "CloudFront docs: Restrict access to an Amazon S3 origin (OAC)", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html" },
      { t: "CloudFront docs: Use managed cache policies", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-managed-cache-policies.html" },
      { t: "CloudFront docs: Add index.html to request URLs without a file name (CloudFront Functions)", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/example_cloudfront_functions_url_rewrite_single_page_apps_section.html" }
    ],

});

INFRA.refs = Object.assign(INFRA.refs || {}, {
    "edge-compute-compare": [
      { t: "Cloudflare Workers: Limits", u: "https://developers.cloudflare.com/workers/platform/limits/" },
      { t: "Amazon CloudFront: Differences between CloudFront Functions and Lambda@Edge", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/edge-functions-choosing.html" },
      { t: "Fastly: Compute resource limits", u: "https://docs.fastly.com/products/compute-resource-limits" }
    ],
    "web-perf-static-sites": [
      { t: "web.dev: Web Vitals", u: "https://web.dev/articles/vitals" },
      { t: "Chrome for Developers: CrUX API", u: "https://developer.chrome.com/docs/crux/api" },
      { t: "Lighthouse CI: Configuration", u: "https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md" }
    ],

  "domains-registrar-dns-hosting": [
    { t: "ICANN: EPP Status Codes - What Do They Mean, and Why Should I Know?", u: "https://www.icann.org/resources/pages/epp-status-codes-2014-06-16-en" },
    { t: "ICANN: Transfer Policy", u: "https://www.icann.org/resources/pages/transfer-policy-2016-06-01-en" },
    { t: "RFC 9364: DNS Security Extensions (DNSSEC)", u: "https://www.rfc-editor.org/rfc/rfc9364" }
  ],
  "tls-certs-acme-caa": [
    { t: "RFC 8555: Automatic Certificate Management Environment (ACME)", u: "https://www.rfc-editor.org/rfc/rfc8555" },
    { t: "RFC 8659: DNS Certification Authority Authorization (CAA) Resource Record", u: "https://www.rfc-editor.org/rfc/rfc8659" },
    { t: "Let's Encrypt: Challenge Types", u: "https://letsencrypt.org/docs/challenge-types/" }
  ],
  "subdomains-wildcard-certs": [
    { t: "RFC 4592: The Role of Wildcards in the Domain Name System", u: "https://www.rfc-editor.org/rfc/rfc4592" },
    { t: "RFC 9525: Service Identity in TLS", u: "https://www.rfc-editor.org/rfc/rfc9525" },
    { t: "Let's Encrypt: Rate Limits", u: "https://letsencrypt.org/docs/rate-limits/" }
  ],
  "email-dns-spf-dkim-dmarc": [
    { t: "RFC 7208: Sender Policy Framework (SPF)", u: "https://www.rfc-editor.org/rfc/rfc7208" },
    { t: "RFC 9989: Domain-Based Message Authentication, Reporting, and Conformance (DMARC)", u: "https://www.rfc-editor.org/rfc/rfc9989" },
    { t: "Google Workspace Admin Help: Email sender guidelines", u: "https://support.google.com/a/answer/81126?hl=en" }
  ],

    "firebase-hosting-deep": [
      { t: "Firebase docs: Configure Hosting behavior (firebase.json)", u: "https://firebase.google.com/docs/hosting/full-config" },
      { t: "Firebase docs: Test locally, then share changes via preview channels and deploy", u: "https://firebase.google.com/docs/hosting/test-preview-deploy" },
      { t: "Firebase docs: Compare App Hosting and Firebase Hosting", u: "https://firebase.google.com/docs/app-hosting/product-comparison" }
    ],
    "amplify-hosting-deep": [
      { t: "Amplify Hosting User Guide: Redirects and rewrites example reference", u: "https://docs.aws.amazon.com/amplify/hosting/userguide/redirect-rewrite-examples.html" },
      { t: "Amplify Hosting User Guide: Build specification reference", u: "https://docs.aws.amazon.com/amplify/hosting/userguide/yml-specification-syntax.html" },
      { t: "AWS Amplify User Guide: AWS Amplify (Amplify Gen 3) and Amplify Hosting compared", u: "https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html" }
    ],
    "gitlab-pages-deep": [
      { t: "GitLab docs: GitLab Pages", u: "https://docs.gitlab.com/user/project/pages/" },
      { t: "GitLab docs: CI/CD YAML syntax reference (pages keyword)", u: "https://docs.gitlab.com/ci/yaml/#pages" },
      { t: "GitLab docs: GitLab Pages parallel deployments", u: "https://docs.gitlab.com/user/project/pages/parallel_deployments/" }
    ],

    "compression-fundamentals": [
      { t: "RFC 1951: DEFLATE Compressed Data Format Specification", u: "https://www.rfc-editor.org/rfc/rfc1951" },
      { t: "RFC 8878: Zstandard Compression and the application/zstd Media Type", u: "https://www.rfc-editor.org/rfc/rfc8878" },
      { t: "Zstandard: Fast real-time compression algorithm (project page and benchmarks)", u: "https://facebook.github.io/zstd/" }
    ],
    "compression-in-infra": [
      { t: "MDN: Content-Encoding", u: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Encoding" },
      { t: "Amazon CloudFront: Serve compressed files", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ServingCompressedFiles.html" },
      { t: "PostgreSQL docs: TOAST", u: "https://www.postgresql.org/docs/current/storage-toast.html" }
    ],
    "image-compression": [
      { t: "MDN: Image file type and format guide", u: "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types" },
      { t: "ITU-T T.81: JPEG digital compression of continuous-tone still images", u: "https://www.w3.org/Graphics/JPEG/itu-t81.pdf" },
      { t: "MDN: Responsive images", u: "https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images" }
    ],

});

INFRA.refs = Object.assign(INFRA.refs || {}, {
    "http-status-codes-complete": [
      { t: "RFC 9110: HTTP Semantics (Status Codes)", u: "https://www.rfc-editor.org/rfc/rfc9110.html" },
      { t: "IANA: HTTP Status Code Registry", u: "https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml" },
      { t: "AWS: Troubleshoot your Application Load Balancers (HTTP 460, 463, 464, 561, 562)", u: "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html" }
    ],
    "grpc-http2-websocket-codes": [
      { t: "gRPC: Status Codes", u: "https://grpc.io/docs/guides/status-codes/" },
      { t: "RFC 9113: HTTP/2 (Error Codes, RST_STREAM, GOAWAY)", u: "https://www.rfc-editor.org/rfc/rfc9113.html" },
      { t: "IANA: WebSocket Protocol Registries (Close Code Number Registry)", u: "https://www.iana.org/assignments/websocket/websocket.xhtml" }
    ],
    "network-status-catalog": [
      { t: "errno(3) - Linux manual page", u: "https://man7.org/linux/man-pages/man3/errno.3.html" },
      { t: "IANA: ICMP Type Numbers and Codes", u: "https://www.iana.org/assignments/icmp-parameters/icmp-parameters.xhtml" },
      { t: "RFC 8914: Extended DNS Errors", u: "https://www.rfc-editor.org/rfc/rfc8914.html" }
    ],

});

INFRA.refs = Object.assign(INFRA.refs || {}, {
    "load-testing-deep": [
      { t: "Grafana k6 docs: Open and closed models", u: "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/" },
      { t: "Grafana k6 docs: Running distributed tests (k6 operator)", u: "https://grafana.com/docs/k6/latest/testing-guides/running-distributed-tests/" },
      { t: "Locust docs: Distributed load generation", u: "https://docs.locust.io/en/stable/running-distributed.html" }
    ],
    "feature-flags-operations": [
      { t: "OpenFeature Specification", u: "https://openfeature.dev/specification/" },
      { t: "flagd docs: Flag definitions", u: "https://flagd.dev/reference/flag-definitions/" },
      { t: "flagd docs: Fractional operation (bucketing)", u: "https://flagd.dev/reference/custom-operations/fractional-operation/" }
    ],

    "api-gateways-compare": [
      { t: "Amazon API Gateway: Quotas for configuring and running a REST API", u: "https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html" },
      { t: "Azure API Management: Feature-based comparison of tiers", u: "https://learn.microsoft.com/en-us/azure/api-management/api-management-features" },
      { t: "Kubernetes Gateway API: Implementations", u: "https://gateway-api.sigs.k8s.io/implementations/" }
    ],
    "service-discovery-deep": [
      { t: "Kubernetes docs: Virtual IPs and Service Proxies", u: "https://kubernetes.io/docs/reference/networking/virtual-ips/" },
      { t: "Kubernetes docs: DNS for Services and Pods", u: "https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/" },
      { t: "Kubernetes SIG Multicluster: Multicluster Services API", u: "https://multicluster.sigs.k8s.io/concepts/multicluster-services-api/" }
    ],

    "email-sending-infra": [
      { t: "Amazon SES: Sending review process FAQs (recommended bounce and complaint rates)", u: "https://docs.aws.amazon.com/ses/latest/dg/faqs-enforcement.html" },
      { t: "Amazon SES: Using the account-level suppression list", u: "https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list.html" },
      { t: "RFC 8058: Signaling One-Click Functionality for List Email Headers", u: "https://www.rfc-editor.org/rfc/rfc8058" }
    ],
"math-napkin-estimation": [
    { t: "The Site Reliability Workbook: Non-Abstract Large System Design", u: "https://sre.google/workbook/non-abstract-design/" },
    { t: "Site Reliability Engineering: Software Engineering in SRE (Auxon capacity planning)", u: "https://sre.google/sre-book/software-engineering-in-sre/" },
    { t: "Site Reliability Engineering: Handling Overload", u: "https://sre.google/sre-book/handling-overload/" }
  ],
  "math-growth-forecasting": [
    { t: "Prometheus docs: Query functions (predict_linear, deriv)", u: "https://prometheus.io/docs/prometheus/latest/querying/functions/" },
    { t: "Python docs: statistics (linear_regression)", u: "https://docs.python.org/3/library/statistics.html" },
    { t: "Site Reliability Engineering: Software Engineering in SRE (Auxon capacity planning)", u: "https://sre.google/sre-book/software-engineering-in-sre/" }
  ],
  "math-cost-arithmetic": [
    { t: "AWS Lambda pricing", u: "https://aws.amazon.com/lambda/pricing/" },
    { t: "AWS docs: What are Savings Plans?", u: "https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html" },
    { t: "Amazon EC2 docs: Spot Instance interruptions", u: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-interruptions.html" }
  ],
"math-availability-nines": [
    { t: "Google SRE book: Availability Table (Appendix A)", u: "https://sre.google/sre-book/availability-table/" },
    { t: "Google SRE book: Embracing Risk", u: "https://sre.google/sre-book/embracing-risk/" },
    { t: "Google SRE workbook: Alerting on SLOs", u: "https://sre.google/workbook/alerting-on-slos/" }
  ],
  "math-probability-for-ops": [
    { t: "Google SRE book: Handling Overload (retry budgets)", u: "https://sre.google/sre-book/handling-overload/" },
    { t: "Dean & Barroso: The Tail at Scale (Google Research)", u: "https://research.google/pubs/the-tail-at-scale/" },
    { t: "Amazon Builders' Library: Timeouts, retries and backoff with jitter", u: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/" }
  ],
  "math-statistics-for-metrics": [
    { t: "Prometheus docs: Histograms and summaries", u: "https://prometheus.io/docs/practices/histograms/" },
    { t: "Prometheus docs: Query functions (histogram_quantile)", u: "https://prometheus.io/docs/prometheus/latest/querying/functions/" },
    { t: "Google SRE book: Monitoring Distributed Systems", u: "https://sre.google/sre-book/monitoring-distributed-systems/" }
  ],
"math-sorting-in-practice": [
    { t: "GNU Coreutils manual: sort invocation", u: "https://www.gnu.org/software/coreutils/manual/html_node/sort-invocation.html" },
    { t: "PostgreSQL docs: Indexes and ORDER BY", u: "https://www.postgresql.org/docs/current/indexes-ordering.html" },
    { t: "Python docs: heapq, heap queue algorithm", u: "https://docs.python.org/3/library/heapq.html" }
  ],
  "math-scaling-laws": [
    { t: "Gunther: A General Theory of Computational Scalability Based on Rational Functions (arXiv)", u: "https://arxiv.org/abs/0808.1431" },
    { t: "Amdahl (1967): Validity of the single processor approach to achieving large scale computing capabilities", u: "https://doi.org/10.1145/1465482.1465560" },
    { t: "Gustafson (1988): Reevaluating Amdahl's law", u: "https://doi.org/10.1145/42411.42415" }
  ],
  "math-storage-bandwidth": [
    { t: "AWS docs: Amazon EBS General Purpose SSD volumes (gp3)", u: "https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html" },
    { t: "AWS docs: Amazon EBS I/O characteristics and monitoring", u: "https://docs.aws.amazon.com/ebs/latest/userguide/ebs-io-characteristics.html" },
    { t: "RFC 7323: TCP Extensions for High Performance (window scaling)", u: "https://www.rfc-editor.org/rfc/rfc7323" }
  ],
"math-caching-math": [
    { t: "AWS: Caching Best Practices", u: "https://aws.amazon.com/caching/best-practices/" },
    { t: "Redis docs: Memory optimization", u: "https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/" },
    { t: "Amazon CloudFront Developer Guide: Increase the proportion of requests that are served directly from the CloudFront caches (cache hit ratio)", u: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cache-hit-ratio.html" }
  ],
  "math-worker-pool-sizing": [
    { t: "Mor Harchol-Balter (CMU): Performance Modeling and Design of Computer Systems: Queueing Theory in Action", u: "https://www.cs.cmu.edu/~harchol/PerformanceModeling/book.html" },
    { t: "Google SRE book: Addressing Cascading Failures", u: "https://sre.google/sre-book/addressing-cascading-failures/" }
  ],
"math-durability": [
    { t: "Amazon S3 User Guide: Data protection in Amazon S3 (durability)", u: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html" },
    { t: "Ceph docs: Erasure code", u: "https://docs.ceph.com/en/latest/rados/operations/erasure-code/" },
    { t: "Availability in Globally Distributed Storage Systems (Google, OSDI 2010)", u: "https://research.google/pubs/availability-in-globally-distributed-storage-systems/" }
  ],
  "math-retries-timeouts-limits": [
    { t: "Amazon Builders' Library: Timeouts, retries, and backoff with jitter", u: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/" },
    { t: "gRPC: Deadlines", u: "https://grpc.io/docs/guides/deadlines/" },
    { t: "gRPC: Retry (retry throttling)", u: "https://grpc.io/docs/guides/retry/" }
  ],
"math-sketches-sizing": [
    { t: "Redis docs: Bloom filter (sizing, EXPANSION, NONSCALING)", u: "https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/" },
    { t: "Redis docs: HyperLogLog", u: "https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/" },
    { t: "Redis docs: Count-min sketch (sizing error and probability)", u: "https://redis.io/docs/latest/develop/data-types/probabilistic/count-min-sketch/" }
  ],
  "math-canary-ab-decisions": [
    { t: "NIST/SEMATECH e-Handbook: Comparing two proportions (7.3.3)", u: "https://www.itl.nist.gov/div898/handbook/prc/section3/prc33.htm" },
    { t: "Google SRE Workbook: Canarying Releases", u: "https://sre.google/workbook/canarying-releases/" },
    { t: "Spinnaker docs: How canary judgment works (Kayenta)", u: "https://spinnaker.io/docs/guides/user/canary/judge/" }
  ],
"azure-storage-account": [
    { t: "Microsoft Learn: Storage account overview", u: "https://learn.microsoft.com/en-us/azure/storage/common/storage-account-overview" },
    { t: "Microsoft Learn: Scalability and performance targets for Blob storage accounts", u: "https://learn.microsoft.com/en-us/azure/storage/common/scalability-targets-standard-account" },
    { t: "Microsoft Learn: Azure Storage redundancy", u: "https://learn.microsoft.com/en-us/azure/storage/common/storage-redundancy" }
  ],
  "azure-key-vault": [
    { t: "Microsoft Learn: Azure RBAC vs. access policies (Key Vault)", u: "https://learn.microsoft.com/en-us/azure/key-vault/general/rbac-access-policy" },
    { t: "Microsoft Learn: Azure Key Vault soft-delete", u: "https://learn.microsoft.com/en-us/azure/key-vault/general/soft-delete-overview" },
    { t: "Microsoft Learn: Azure Key Vault service limits", u: "https://learn.microsoft.com/en-us/azure/key-vault/general/service-limits" }
  ],
  "azure-cosmos-db": [
    { t: "Microsoft Learn: Request Units in Azure Cosmos DB", u: "https://learn.microsoft.com/en-us/azure/cosmos-db/request-units" },
    { t: "Microsoft Learn: Azure Cosmos DB service quotas and default limits", u: "https://learn.microsoft.com/en-us/azure/cosmos-db/concepts-limits" },
    { t: "Microsoft Learn: Consistency levels in Azure Cosmos DB", u: "https://learn.microsoft.com/en-us/azure/cosmos-db/consistency-levels" }
  ],
"azure-event-hubs": [
    { t: "Microsoft Learn: Azure Event Hubs quotas and limits", u: "https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-quotas" },
    { t: "Microsoft Learn: Scaling with Event Hubs (throughput units, processing units, partitions)", u: "https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-scalability" },
    { t: "Microsoft Learn: Azure Event Hubs geo-replication", u: "https://learn.microsoft.com/en-us/azure/event-hubs/geo-replication" }
  ],
  "azure-event-grid": [
    { t: "Microsoft Learn: Introduction to Azure Event Grid", u: "https://learn.microsoft.com/en-us/azure/event-grid/overview" },
    { t: "Microsoft Learn: Azure Event Grid quotas and limits", u: "https://learn.microsoft.com/en-us/azure/event-grid/quotas-limits" },
    { t: "Microsoft Learn: Event Grid message delivery and retry", u: "https://learn.microsoft.com/en-us/azure/event-grid/delivery-and-retry" }
  ],
  "azure-service-bus": [
    { t: "Microsoft Learn: What is Azure Service Bus?", u: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messaging-overview" },
    { t: "Microsoft Learn: Azure Service Bus quotas and limits", u: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-quotas" },
    { t: "Microsoft Learn: Message transfers, locks, and settlement", u: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-transfers-locks-settlement" }
  ],
"azure-iot-hub": [
    { t: "Microsoft Learn: Azure IoT Hub scaling (tiers, units, editions)", u: "https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-scaling" },
    { t: "Microsoft Learn: Understand Azure IoT Hub quotas and throttling", u: "https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-quotas-throttling" },
    { t: "Microsoft Learn: Understand Azure IoT Hub message routing", u: "https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-messages-d2c" }
  ],
  "azure-functions-app-service": [
    { t: "Microsoft Learn: Azure Functions scale and hosting", u: "https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale" },
    { t: "Microsoft Learn: Azure App Service plans", u: "https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans" },
    { t: "Microsoft Learn: Set up staging environments (deployment slots) in Azure App Service", u: "https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots" }
  ],
  "azure-monitor-log-analytics": [
    { t: "Microsoft Learn: Azure Monitor Logs (table plans)", u: "https://learn.microsoft.com/en-us/azure/azure-monitor/logs/data-platform-logs" },
    { t: "Microsoft Learn: Manage data retention in a Log Analytics workspace", u: "https://learn.microsoft.com/en-us/azure/azure-monitor/logs/data-retention-configure" },
    { t: "Microsoft Learn: What is Azure Data Explorer?", u: "https://learn.microsoft.com/en-us/azure/data-explorer/data-explorer-overview" }
  ],
"aws-dynamodb": [
    { t: "Amazon DynamoDB Developer Guide: Quotas", u: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html" },
    { t: "Amazon DynamoDB: Best practices for designing and using partition keys", u: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html" },
    { t: "Amazon DynamoDB: How global tables work (MREC and MRSC)", u: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html" }
  ],
  "aws-sqs-sns": [
    { t: "Amazon SQS Developer Guide: Message quotas", u: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html" },
    { t: "AWS General Reference: Amazon SNS endpoints and quotas", u: "https://docs.aws.amazon.com/general/latest/gr/sns.html" },
    { t: "AWS Lambda Developer Guide: Configuring scaling behavior for SQS event source mappings", u: "https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-scaling.html" }
  ],
  "aws-kinesis": [
    { t: "Amazon Kinesis Data Streams: Quotas and limits", u: "https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html" },
    { t: "Amazon Kinesis Data Streams: Choose the right capacity mode", u: "https://docs.aws.amazon.com/streams/latest/dev/how-do-i-size-a-stream.html" },
    { t: "Amazon Data Firehose: Quotas", u: "https://docs.aws.amazon.com/firehose/latest/dev/limits.html" }
  ],
"aws-eventbridge": [
    { t: "Amazon EventBridge User Guide: What is Amazon EventBridge?", u: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html" },
    { t: "Amazon EventBridge User Guide: Amazon EventBridge quotas", u: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-quota.html" },
    { t: "Amazon EventBridge User Guide: Using dead-letter queues to process undelivered events", u: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-dlq.html" }
  ],
  "aws-lambda": [
    { t: "AWS Lambda Developer Guide: Lambda quotas", u: "https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html" },
    { t: "AWS Lambda Developer Guide: Event Function scaling behavior", u: "https://docs.aws.amazon.com/lambda/latest/dg/scaling-behavior.html" },
    { t: "AWS Lambda Developer Guide: Improving startup performance with Lambda SnapStart", u: "https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html" }
  ],
  "aws-kms-secrets-manager": [
    { t: "AWS KMS Developer Guide: Request quotas", u: "https://docs.aws.amazon.com/kms/latest/developerguide/requests-per-second.html" },
    { t: "AWS Secrets Manager User Guide: AWS Secrets Manager quotas", u: "https://docs.aws.amazon.com/secretsmanager/latest/userguide/reference_limits.html" },
    { t: "AWS Systems Manager User Guide: Choosing parameter tiers in Parameter Store", u: "https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html" }
  ],
"aws-rds-aurora": [
    { t: "Amazon RDS User Guide: Multi-AZ DB cluster deployments", u: "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/multi-az-db-clusters-concepts.html" },
    { t: "Amazon Aurora User Guide: How Aurora Serverless works", u: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.how-it-works.html" },
    { t: "Amazon Aurora User Guide: Using Amazon Aurora Global Database", u: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html" }
  ],
  "aws-iot-core": [
    { t: "AWS IoT Core Developer Guide: MQTT", u: "https://docs.aws.amazon.com/iot/latest/developerguide/mqtt.html" },
    { t: "AWS General Reference: AWS IoT Core endpoints and quotas", u: "https://docs.aws.amazon.com/general/latest/gr/iot-core.html" },
    { t: "AWS IoT Core pricing", u: "https://aws.amazon.com/iot-core/pricing/" }
  ],
  "aws-cloudwatch": [
    { t: "Amazon CloudWatch User Guide: Metrics concepts", u: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html" },
    { t: "Amazon CloudWatch Logs User Guide: Log classes", u: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatch_Logs_Log_Classes.html" },
    { t: "Amazon CloudWatch pricing", u: "https://aws.amazon.com/cloudwatch/pricing/" }
  ],
"gcp-pubsub": [
    { t: "Google Cloud docs: Pub/Sub overview", u: "https://cloud.google.com/pubsub/docs/overview" },
    { t: "Google Cloud docs: Pub/Sub quotas and limits", u: "https://cloud.google.com/pubsub/quotas" },
    { t: "Google Cloud docs: Pub/Sub exactly-once delivery", u: "https://cloud.google.com/pubsub/docs/exactly-once-delivery" }
  ],
  "gcp-cloud-storage": [
    { t: "Google Cloud docs: Cloud Storage storage classes", u: "https://cloud.google.com/storage/docs/storage-classes" },
    { t: "Google Cloud docs: Cloud Storage soft delete", u: "https://cloud.google.com/storage/docs/soft-delete" },
    { t: "Google Cloud docs: Cloud Storage request rate and access distribution guidelines", u: "https://cloud.google.com/storage/docs/request-rate" }
  ],
  "gcp-bigquery": [
    { t: "Google Cloud docs: BigQuery pricing", u: "https://cloud.google.com/bigquery/pricing" },
    { t: "Google Cloud docs: BigQuery best practices for controlling costs", u: "https://cloud.google.com/bigquery/docs/best-practices-costs" },
    { t: "Google Cloud docs: BigQuery time travel and fail-safe", u: "https://cloud.google.com/bigquery/docs/time-travel" }
  ],
"gcp-spanner": [
    { t: "Spanner docs: Editions overview", u: "https://docs.cloud.google.com/spanner/docs/editions-overview" },
    { t: "Spanner docs: Quotas and limits", u: "https://docs.cloud.google.com/spanner/quotas" },
    { t: "Spanner docs: Schema design best practices", u: "https://docs.cloud.google.com/spanner/docs/schema-design" }
  ],
  "gcp-firestore": [
    { t: "Firestore docs: Best practices", u: "https://docs.cloud.google.com/firestore/docs/best-practices" },
    { t: "Firestore docs: Quotas and limits", u: "https://docs.cloud.google.com/firestore/quotas" },
    { t: "Firestore docs: Editions overview", u: "https://docs.cloud.google.com/firestore/docs/editions-overview" }
  ],
  "gcp-bigtable": [
    { t: "Bigtable docs: Schema design best practices", u: "https://docs.cloud.google.com/bigtable/docs/schema-design" },
    { t: "Bigtable docs: Understand performance", u: "https://docs.cloud.google.com/bigtable/docs/performance" },
    { t: "Bigtable docs: App profiles overview", u: "https://docs.cloud.google.com/bigtable/docs/app-profiles" }
  ],
"gcp-cloud-run": [
    { t: "Google Cloud: What is Cloud Run", u: "https://cloud.google.com/run/docs/overview/what-is-cloud-run" },
    { t: "Google Cloud: Cloud Run quotas and limits", u: "https://cloud.google.com/run/quotas" },
    { t: "Google Cloud: Cloud Run pricing", u: "https://cloud.google.com/run/pricing" }
  ],
  "gcp-secret-manager-kms": [
    { t: "Google Cloud: Secret Manager overview", u: "https://cloud.google.com/secret-manager/docs/overview" },
    { t: "Google Cloud: Cloud Key Management Service overview", u: "https://cloud.google.com/kms/docs/key-management-service" },
    { t: "Google Cloud: Workload Identity Federation", u: "https://cloud.google.com/iam/docs/workload-identity-federation" }
  ],
  "gcp-cloud-sql": [
    { t: "Google Cloud: Cloud SQL editions overview (PostgreSQL)", u: "https://cloud.google.com/sql/docs/postgres/editions-intro" },
    { t: "Google Cloud: Cloud SQL for PostgreSQL, about high availability", u: "https://cloud.google.com/sql/docs/postgres/high-availability" },
    { t: "Google Cloud: Cloud SQL for PostgreSQL quotas and limits", u: "https://cloud.google.com/sql/docs/postgres/quotas" }
  ],
  "lang-go-basics": [
    { t: "A Tour of Go", u: "https://go.dev/tour/welcome/1" },
    { t: "Effective Go", u: "https://go.dev/doc/effective_go" },
    { t: "Go blog: Working with Errors in Go 1.13", u: "https://go.dev/blog/go1.13-errors" }
  ],
  "lang-js-ts-backend": [
    { t: "Node.js docs: The Node.js Event Loop", u: "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick" },
    { t: "TypeScript Handbook: Narrowing", u: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html" },
    { t: "MDN: Promise.allSettled()", u: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled" }
  ],
  "lang-java-essentials": [
    { t: "JEP 444: Virtual Threads", u: "https://openjdk.org/jeps/444" },
    { t: "JEP 491: Synchronize Virtual Threads without Pinning", u: "https://openjdk.org/jeps/491" },
    { t: "JEP 441: Pattern Matching for switch", u: "https://openjdk.org/jeps/441" }
  ],
  "lang-csharp-essentials": [
    { t: "Microsoft Learn: What's new in C# 15", u: "https://learn.microsoft.com/en-us/dotnet/csharp/whats-new/csharp-15" },
    { t: "Microsoft Learn: Debug ThreadPool starvation", u: "https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-threadpool-starvation" },
    { t: "Microsoft Learn: Garbage collector config settings", u: "https://learn.microsoft.com/en-us/dotnet/core/runtime-config/garbage-collector" }
  ],
  "lang-scala-essentials": [
    { t: "Scala 3 Book", u: "https://docs.scala-lang.org/scala3/book/introduction.html" },
    { t: "Scala 3.9 release announcement", u: "https://scala-lang.org/news/3.9/" },
    { t: "Spark docs: Running Spark on Kubernetes", u: "https://spark.apache.org/docs/latest/running-on-kubernetes.html" }
  ],
  "lang-compare": [
    { t: "Go docs: A Guide to the Go Garbage Collector", u: "https://go.dev/doc/gc-guide" },
    { t: "Node.js docs: Don't Block the Event Loop", u: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { t: "Microsoft Learn: Cancellation in managed threads", u: "https://learn.microsoft.com/en-us/dotnet/standard/threading/cancellation-in-managed-threads" }
  ],
  "k8s-operator-build": [
    { t: "Kubebuilder Book: Quick Start", u: "https://book.kubebuilder.io/quick-start" },
    { t: "Kubernetes docs: Finalizers", u: "https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/" },
    { t: "Kubernetes docs: Owners and Dependents", u: "https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/" }
  ],
  "k8s-scaling-together": [
    { t: "Kubernetes docs: Resource Management for Pods and Containers", u: "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/" },
    { t: "Kubernetes docs: Horizontal Pod Autoscaling", u: "https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/" },
    { t: "Kubernetes docs: Vertical Pod Autoscaling", u: "https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/" },
    { t: "Karpenter docs: Disruption", u: "https://karpenter.sh/docs/concepts/disruption/" }
  ],
  "k8s-autoscaler-vs-gitops": [
    { t: "Argo CD docs: Diff Customization", u: "https://argo-cd.readthedocs.io/en/stable/user-guide/diffing/" },
    { t: "Kubernetes docs: Server-Side Apply", u: "https://kubernetes.io/docs/reference/using-api/server-side-apply/" },
    { t: "Kubernetes docs: Resize CPU and Memory Resources assigned to Containers", u: "https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/" },
    { t: "Helm 4 Overview", u: "https://helm.sh/docs/overview/" }
  ],
  "k8s-kueue-gpu-sharing": [
    { t: "Kueue docs: Cluster Queue", u: "https://kueue.sigs.k8s.io/docs/concepts/cluster_queue/" },
    { t: "NVIDIA GPU Operator: Time-Slicing GPUs in Kubernetes", u: "https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/gpu-sharing.html" },
    { t: "vLLM docs: Optimization and Tuning", u: "https://docs.vllm.ai/en/stable/configuration/optimization/" }
  ],
  "hadoop-in-production": [{ t: "HDFS architecture", u: "https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html" }, { t: "HDFS high availability with the Quorum Journal Manager", u: "https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HDFSHighAvailabilityWithQJM.html" }, { t: "HDFS erasure coding", u: "https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HDFSErasureCoding.html" }],
  "spark-performance": [{ t: "Spark SQL performance tuning", u: "https://spark.apache.org/docs/latest/sql-performance-tuning.html" }, { t: "Spark tuning guide (memory)", u: "https://spark.apache.org/docs/latest/tuning.html" }, { t: "Spark web UI", u: "https://spark.apache.org/docs/latest/web-ui.html" }],
  "airflow-orchestration": [{ t: "Airflow best practices", u: "https://airflow.apache.org/docs/apache-airflow/stable/best-practices.html" }, { t: "Airflow architecture overview", u: "https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html" }, { t: "Airflow backfill", u: "https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/backfill.html" }],
  "trino-query-engines": [{ t: "Trino concepts", u: "https://trino.io/docs/current/overview/concepts.html" }, { t: "Trino fault-tolerant execution", u: "https://trino.io/docs/current/admin/fault-tolerant-execution.html" }, { t: "Trino Iceberg connector", u: "https://trino.io/docs/current/connector/iceberg.html" }],
  "ha-every-layer": [{ t: "AWS Well-Architected: reliability pillar", u: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html" }, { t: "Google SRE book: addressing cascading failures", u: "https://sre.google/sre-book/addressing-cascading-failures/" }, { t: "Linux kernel: bonding", u: "https://docs.kernel.org/networking/bonding.html" }],
  "ha-vip-keepalived": [{ t: "Keepalived configuration manual", u: "https://keepalived.readthedocs.io/en/latest/configuration_synopsis.html" }, { t: "RFC 9568: VRRP version 3", u: "https://www.rfc-editor.org/rfc/rfc9568.html" }, { t: "HAProxy documentation", u: "https://docs.haproxy.org/" }],
  "k8s-ha-cluster": [{ t: "Kubernetes: highly available clusters with kubeadm", u: "https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/" }, { t: "Kubernetes: pod topology spread constraints", u: "https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/" }, { t: "Kubernetes: node shutdowns", u: "https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/" }],
  "one-ip-many-apps": [{ t: "Cloudflare: network ports", u: "https://developers.cloudflare.com/fundamentals/reference/network-ports/" }, { t: "Docker Compose networking", u: "https://docs.docker.com/compose/how-tos/networking/" }, { t: "Caddy: reverse_proxy", u: "https://caddyserver.com/docs/caddyfile/directives/reverse_proxy" }, { t: "Cloudflare: Origin Rules", u: "https://developers.cloudflare.com/rules/origin-rules/" }],
  "cdn-cloudflare-pages-diff": [{ t: "GitHub Pages limits", u: "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits" }, { t: "Cloudflare Pages limits", u: "https://developers.cloudflare.com/pages/platform/limits/" }, { t: "Cloudflare: default cache behavior", u: "https://developers.cloudflare.com/cache/concepts/default-cache-behavior/" }],
  "sec-cloud-posture": [{ t: "Prowler documentation", u: "https://docs.prowler.com/" }, { t: "AWS Security Hub: what it is", u: "https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html" }, { t: "Microsoft Defender for Cloud: attack paths", u: "https://learn.microsoft.com/en-us/azure/defender-for-cloud/concept-attack-path" }],
  "sec-incident-cloud-k8s": [{ t: "NIST SP 800-61 Rev. 3", u: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r3.pdf" }, { t: "Kubernetes: network policies", u: "https://kubernetes.io/docs/concepts/services-networking/network-policies/" }, { t: "Kubernetes: debug running pods", u: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/" }],
  "sec-identity-attacks": [{ t: "Microsoft Entra: revoke user access", u: "https://learn.microsoft.com/en-us/entra/identity/users/users-revoke-access" }, { t: "Microsoft Entra: continuous access evaluation", u: "https://learn.microsoft.com/en-us/entra/identity/conditional-access/concept-continuous-access-evaluation" }, { t: "MITRE ATT&CK: steal web session cookie", u: "https://attack.mitre.org/techniques/T1539/" }],
  "sec-threat-intel": [{ t: "STIX 2.1 specification", u: "https://docs.oasis-open.org/cti/stix/v2.1/stix-v2.1.html" }, { t: "TAXII 2.1 specification", u: "https://docs.oasis-open.org/cti/taxii/v2.1/taxii-v2.1.html" }, { t: "FIRST: Traffic Light Protocol", u: "https://www.first.org/tlp/" }],
  "aisec-agentic-top10": [{ t: "OWASP Top 10 for Agentic Applications 2026", u: "https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/" }, { t: "MCP: security best practices", u: "https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices" }, { t: "MITRE ATLAS", u: "https://atlas.mitre.org/" }],
  "ops-noc-shift": [{ t: "Prometheus Alertmanager: grouping, inhibition, silences", u: "https://prometheus.io/docs/alerting/latest/alertmanager/" }, { t: "RFC 7011: IPFIX", u: "https://www.rfc-editor.org/rfc/rfc7011.html" }, { t: "RFC 2863: the interfaces MIB", u: "https://www.rfc-editor.org/rfc/rfc2863.html" }],
  "db-three-ways": [{ t: "PostgreSQL: window functions", u: "https://www.postgresql.org/docs/current/tutorial-window.html" }, { t: "MongoDB: $setWindowFields", u: "https://www.mongodb.com/docs/manual/reference/operator/aggregation/setWindowFields/" }, { t: "Elasticsearch: collapse search results", u: "https://www.elastic.co/guide/en/elasticsearch/reference/current/collapse-search-results.html" }],
  "work-tickets-product": [{ t: "The Scrum Guide", u: "https://scrumguides.org/scrum-guide.html" }, { t: "DORA: working in small batches", u: "https://dora.dev/capabilities/working-in-small-batches/" }, { t: "DORA: work in process limits", u: "https://dora.dev/capabilities/wip-limits/" }],
  "pwa-how-it-works": [{ t: "MDN: Progressive web apps", u: "https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps" }, { t: "MDN: Using service workers", u: "https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers" }, { t: "WebKit: web push for web apps on iOS and iPadOS", u: "https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/" }],
  "pwa-offline-sync-updates": [{ t: "web.dev: the service worker lifecycle", u: "https://web.dev/articles/service-worker-lifecycle" }, { t: "MDN: storage quotas and eviction", u: "https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria" }, { t: "MDN: Background Synchronization API", u: "https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API" }],
  "cilium-datapath": [{ t: "Cilium docs: Routing", u: "https://docs.cilium.io/en/stable/network/concepts/routing/" }, { t: "Cilium docs: Kubernetes without kube-proxy", u: "https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/" }, { t: "Cilium docs: Tuning guide", u: "https://docs.cilium.io/en/stable/operations/performance/tuning/" }, { t: "Cilium docs: eBPF maps", u: "https://docs.cilium.io/en/stable/network/ebpf/maps/" }],
  "cilium-network-policy": [{ t: "Cilium docs: Policy enforcement modes", u: "https://docs.cilium.io/en/stable/security/policy/intro/" }, { t: "Cilium docs: Layer 3 policies", u: "https://docs.cilium.io/en/stable/security/policy/layer3/" }, { t: "Cilium docs: Layer 7 policies", u: "https://docs.cilium.io/en/stable/security/policy/layer7/" }, { t: "Cilium docs: Creating policies from verdicts", u: "https://docs.cilium.io/en/stable/security/policy-creation/" }],
  "cilium-edge-multicluster": [{ t: "Cilium docs: Egress gateway", u: "https://docs.cilium.io/en/stable/network/egress-gateway/egress-gateway/" }, { t: "Cilium docs: BGP control plane resources", u: "https://docs.cilium.io/en/stable/network/bgp-control-plane/bgp-control-plane-configuration/" }, { t: "Cilium docs: L2 announcements", u: "https://docs.cilium.io/en/stable/network/l2-announcements/" }, { t: "Cilium docs: Cluster Mesh global services", u: "https://docs.cilium.io/en/stable/network/clustermesh/global-services/" }],
  "cilium-operations": [{ t: "Cilium docs: Troubleshooting", u: "https://docs.cilium.io/en/stable/operations/troubleshooting/" }, { t: "Cilium docs: Upgrade guide", u: "https://docs.cilium.io/en/stable/operations/upgrade/" }, { t: "Cilium docs: Migrating a cluster to Cilium", u: "https://docs.cilium.io/en/stable/installation/k8s-install-migration/" }, { t: "Cilium docs: Monitoring and metrics", u: "https://docs.cilium.io/en/stable/observability/metrics/" }],
  "hw-motherboard": [{ t: "Microsoft Learn: Boot and UEFI", u: "https://learn.microsoft.com/en-us/windows-hardware/drivers/bringup/boot-and-uefi" }, { t: "man7.org: lspci(8)", u: "https://man7.org/linux/man-pages/man8/lspci.8.html" }, { t: "Linux kernel docs: How to write Linux PCI drivers", u: "https://docs.kernel.org/PCI/pci.html" }],
  "hw-cpu-gpu-ram": [{ t: "NVIDIA CUDA Programming Guide", u: "https://docs.nvidia.com/cuda/cuda-programming-guide/index.html" }, { t: "NVIDIA H100 GPU", u: "https://www.nvidia.com/en-us/data-center/h100/" }, { t: "man7.org: vmstat(8)", u: "https://man7.org/linux/man-pages/man8/vmstat.8.html" }],
  "hw-arm-intel-amd": [{ t: "Docker docs: Multi-platform builds", u: "https://docs.docker.com/build/building/multi-platform/" }, { t: "AWS Graviton processors", u: "https://aws.amazon.com/ec2/graviton/" }, { t: "Arm: Introducing the Arm architecture", u: "https://support.arm.com/documentation/102404/latest/" }],
  "hw-usb-video-cables": [{ t: "USB-IF: USB Power Delivery", u: "https://www.usb.org/usb-charger-pd" }, { t: "USB-IF: USB4", u: "https://www.usb.org/usb4" }, { t: "DisplayPort FAQ (VESA)", u: "https://www.displayport.org/faq/" }, { t: "HDMI specifications and programs", u: "https://www.hdmi.org/spec/index" }],
  "hw-network-cables": [{ t: "IEEE 802.3-2022: Standard for Ethernet", u: "https://standards.ieee.org/ieee/802.3/10422/" }, { t: "Ethernet Alliance: Ethernet Roadmap", u: "https://ethernetalliance.org/technology/ethernet-roadmap/" }, { t: "man7.org: ethtool(8)", u: "https://man7.org/linux/man-pages/man8/ethtool.8.html" }],
  "hw-power-heat": [{ t: "80 PLUS: PSU ratings explained", u: "https://www.clearesult.com/80plus/80plus-psu-ratings-explained" }, { t: "Linux kernel docs: CPU Performance Scaling", u: "https://docs.kernel.org/admin-guide/pm/cpufreq.html" }, { t: "Linux kernel docs: Thermal", u: "https://docs.kernel.org/driver-api/thermal/index.html" }],
  "game-engine-3d": [{ t: "Godot docs: Idle and physics processing", u: "https://docs.godotengine.org/en/stable/tutorials/scripting/idle_and_physics_processing.html" }, { t: "Unity Manual: Event function execution order", u: "https://docs.unity.com/en-us/engine/current/manual/scripting/managing-update-order/execution-order" }, { t: "Unity plans and pricing", u: "https://unity.com/products/pricing-updates" }],
  "gpu-frame-rendering": [{ t: "Vulkan specification: Pipelines", u: "https://docs.vulkan.org/spec/latest/chapters/pipelines.html" }, { t: "Microsoft Learn: Direct3D 11 graphics pipeline", u: "https://learn.microsoft.com/en-us/windows/win32/direct3d11/overviews-direct3d-11-graphics-pipeline" }, { t: "Unreal Engine: Nanite virtualized geometry", u: "https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine" }],
  "game-multiplayer-servers": [{ t: "Agones: GameServer specification", u: "https://agones.dev/site/docs/reference/gameserver/" }, { t: "Agones: Fleet specification", u: "https://agones.dev/site/docs/reference/fleet/" }, { t: "Godot docs: High-level multiplayer", u: "https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html" }],
  "net-packet-capture": [{ t: "tcpdump man page", u: "https://www.tcpdump.org/manpages/tcpdump.1.html" }, { t: "pcap-filter(7): packet filter syntax", u: "https://www.tcpdump.org/manpages/pcap-filter.7.html" }, { t: "Wireshark User's Guide: Building display filter expressions", u: "https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html" }, { t: "Kubernetes docs: Debug Running Pods (ephemeral containers, node debugging)", u: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/" }],
  "net-path-tracing": [{ t: "tracepath(8) man page", u: "https://man7.org/linux/man-pages/man8/tracepath.8.html" }, { t: "Everything curl: write-out variables", u: "https://everything.curl.dev/usingcurl/verbose/writeout.html" }, { t: "AWS docs: What is Reachability Analyzer?", u: "https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html" }, { t: "Microsoft Learn: Azure Network Watcher overview", u: "https://learn.microsoft.com/en-us/azure/network-watcher/network-watcher-overview" }],
  "net-traffic-mirroring-flows": [{ t: "AWS docs: What is Traffic Mirroring?", u: "https://docs.aws.amazon.com/vpc/latest/mirroring/what-is-traffic-mirroring.html" }, { t: "Google Cloud docs: Packet Mirroring", u: "https://docs.cloud.google.com/vpc/docs/packet-mirroring" }, { t: "Microsoft Learn: Azure virtual network TAP overview", u: "https://learn.microsoft.com/en-us/azure/virtual-network/virtual-network-tap-overview" }, { t: "RFC 7011: IP Flow Information Export (IPFIX) Protocol", u: "https://www.rfc-editor.org/rfc/rfc7011" }, { t: "AWS docs: Flow log records", u: "https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html" }],
  "cloud-vm-cli-access": [{ t: "AWS docs: AWS Systems Manager Session Manager", u: "https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html" }, { t: "AWS docs: Connect using EC2 Instance Connect Endpoint", u: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connect-using-eice.html" }, { t: "Google Cloud docs: Using IAP for TCP forwarding", u: "https://docs.cloud.google.com/iap/docs/using-tcp-forwarding" }, { t: "Microsoft Learn: Connect to a VM using Bastion and the native client", u: "https://learn.microsoft.com/en-us/azure/bastion/connect-vm-native-client-linux" }],
  "sec-ndr-network-detection": [{ t: "Zeek docs: conn.log", u: "https://docs.zeek.org/en/master/reference/logs/conn.html" }, { t: "Suricata docs: Rules format", u: "https://docs.suricata.io/en/latest/rules/intro.html" }, { t: "NIST SP 800-94: Intrusion Detection and Prevention Systems", u: "https://csrc.nist.gov/pubs/sp/800/94/final" }, { t: "AWS docs: What is Traffic Mirroring?", u: "https://docs.aws.amazon.com/vpc/latest/mirroring/what-is-traffic-mirroring.html" }],
  "sec-security-roles": [{ t: "NIST SP 800-181: Workforce Framework for Cybersecurity (NICE)", u: "https://csrc.nist.gov/pubs/sp/800/181/r1/final" }, { t: "MITRE ATT&CK: Groups", u: "https://attack.mitre.org/groups/" }, { t: "Microsoft Learn: How Microsoft names threat actors", u: "https://learn.microsoft.com/en-us/defender-xdr/microsoft-threat-actor-naming" }, { t: "Microsoft Security: BitUnlocker, research by the STORM team", u: "https://techcommunity.microsoft.com/blog/microsoft-security-blog/bitunlocker-leveraging-windows-recovery-to-extract-bitlocker-secrets/4442806" }]
});

// Role lessons: DBA, mobile, client/QA, data and role maps
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "dba-postgres-config-tuning": [
    {"t":"PostgreSQL docs: Resource Consumption (memory settings)","u":"https://www.postgresql.org/docs/current/runtime-config-resource.html"},
    {"t":"PostgreSQL docs: WAL Configuration (checkpoints)","u":"https://www.postgresql.org/docs/current/wal-configuration.html"},
    {"t":"PostgreSQL docs: Automatic Vacuuming settings","u":"https://www.postgresql.org/docs/current/runtime-config-autovacuum.html"}
  ],
  "dba-postgres-major-upgrades": [
    {"t":"PostgreSQL docs: pg_upgrade","u":"https://www.postgresql.org/docs/current/pgupgrade.html"},
    {"t":"PostgreSQL docs: Logical Replication Restrictions","u":"https://www.postgresql.org/docs/current/logical-replication-restrictions.html"},
    {"t":"Amazon RDS: Blue/Green Deployments","u":"https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments.html"}
  ],
  "dba-security-roles-audit": [
    {"t":"PostgreSQL docs: ALTER DEFAULT PRIVILEGES","u":"https://www.postgresql.org/docs/current/sql-alterdefaultprivileges.html"},
    {"t":"PostgreSQL docs: The pg_hba.conf File","u":"https://www.postgresql.org/docs/current/auth-pg-hba-conf.html"},
    {"t":"pgAudit: PostgreSQL Audit Extension","u":"https://github.com/pgaudit/pgaudit"}
  ],
  "dba-mysql-operations": [
    {"t":"MySQL 8.4 Reference Manual: Redo Log","u":"https://dev.mysql.com/doc/refman/8.4/en/innodb-redo-log.html"},
    {"t":"MySQL 8.4 Reference Manual: Replication with Global Transaction Identifiers","u":"https://dev.mysql.com/doc/refman/8.4/en/replication-gtids.html"},
    {"t":"Percona XtraBackup 8.4 documentation","u":"https://docs.percona.com/percona-xtrabackup/8.4/"}
  ],
  "dba-sql-server-essentials": [
    {"t":"Microsoft Learn: Recovery Models (SQL Server)","u":"https://learn.microsoft.com/en-us/sql/relational-databases/backup-restore/recovery-models-sql-server"},
    {"t":"Microsoft Learn: What is an Always On availability group?","u":"https://learn.microsoft.com/en-us/sql/database-engine/availability-groups/windows/overview-of-always-on-availability-groups-sql-server"},
    {"t":"Microsoft Learn: Monitor performance by using the Query Store","u":"https://learn.microsoft.com/en-us/sql/relational-databases/performance/monitoring-performance-by-using-the-query-store"}
  ],
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "mobile-platforms-lifecycle": [
    {"t":"Android Developers: The activity lifecycle","u":"https://developer.android.com/guide/components/activities/activity-lifecycle"},
    {"t":"Apple Developer: Supporting associated domains","u":"https://developer.apple.com/documentation/xcode/supporting-associated-domains"},
    {"t":"Android Developers: ANRs","u":"https://developer.android.com/topic/performance/vitals/anr"}
  ],
  "mobile-release-engineering": [
    {"t":"App Store Connect Help: Release a version update in phases","u":"https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases"},
    {"t":"Play Console Help: Use Play App Signing","u":"https://support.google.com/googleplay/android-developer/answer/9842756"},
    {"t":"Expo docs: EAS Update introduction","u":"https://docs.expo.dev/eas-update/introduction/"}
  ],
  "mobile-api-offline-sync": [
    {"t":"Android Developers: Build an offline-first app","u":"https://developer.android.com/topic/architecture/data-layer/offline-first"},
    {"t":"Android Developers: WorkManager (persistent work)","u":"https://developer.android.com/develop/background-work/background-tasks/persistent"},
    {"t":"Android Developers: Network security configuration","u":"https://developer.android.com/privacy-and-security/security-config"}
  ],
  "mobile-crashes-observability-testing": [
    {"t":"Android Developers: Android vitals","u":"https://developer.android.com/topic/performance/vitals"},
    {"t":"Firebase Crashlytics: Get readable crash reports (iOS)","u":"https://firebase.google.com/docs/crashlytics/ios/get-deobfuscated-reports"},
    {"t":"Apple Developer: MetricKit","u":"https://developer.apple.com/documentation/metrickit"}
  ],
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "web-browser-security-model": [
    {"t":"MDN: Cross-Origin Resource Sharing (CORS)","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS"},
    {"t":"MDN: Set-Cookie header","u":"https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie"},
    {"t":"OWASP Cross-Site Request Forgery Prevention Cheat Sheet","u":"https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html"}
  ],
  "web-accessibility": [
    {"t":"W3C: Web Content Accessibility Guidelines (WCAG) 2.2","u":"https://www.w3.org/TR/WCAG22/"},
    {"t":"WAI-ARIA Authoring Practices Guide: Read Me First","u":"https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/"},
    {"t":"Playwright docs: Accessibility testing","u":"https://playwright.dev/docs/accessibility-testing"}
  ],
  "web-frontend-state-data": [
    {"t":"TanStack Query: Important Defaults","u":"https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults"},
    {"t":"TanStack Query: Optimistic Updates","u":"https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates"},
    {"t":"MDN: AbortController","u":"https://developer.mozilla.org/en-US/docs/Web/API/AbortController"}
  ],
  "qa-e2e-automation": [
    {"t":"Playwright docs: Best Practices","u":"https://playwright.dev/docs/best-practices"},
    {"t":"Playwright docs: Authentication","u":"https://playwright.dev/docs/auth"},
    {"t":"Playwright docs: Sharding","u":"https://playwright.dev/docs/test-sharding"}
  ],
  "qa-test-data-environments": [
    {"t":"WireMock documentation","u":"https://wiremock.org/docs/"},
    {"t":"Pact Broker: Can I Deploy","u":"https://docs.pact.io/pact_broker/can_i_deploy"},
    {"t":"The Twelve-Factor App: Dev/prod parity","u":"https://12factor.net/dev-prod-parity"}
  ],
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "de-dimensional-modeling": [
    {"t":"Kimball Group: Dimensional Modeling Techniques","u":"https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/"},
    {"t":"Kimball Group: Type 2: Add New Row","u":"https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/"},
    {"t":"Databricks docs: What is the medallion lakehouse architecture?","u":"https://docs.databricks.com/aws/en/lakehouse/medallion"}
  ],
  "ae-dbt-in-practice": [
    {"t":"dbt docs: How we structure our dbt projects","u":"https://docs.getdbt.com/best-practices/how-we-structure/1-guide-overview"},
    {"t":"dbt docs: About incremental strategy","u":"https://docs.getdbt.com/docs/build/incremental-strategy"},
    {"t":"dbt docs: About microbatch incremental models","u":"https://docs.getdbt.com/docs/build/incremental-microbatch"}
  ],
  "ae-metrics-semantic-layer": [
    {"t":"dbt docs: dbt Semantic Layer","u":"https://docs.getdbt.com/docs/use-dbt-semantic-layer/dbt-sl"},
    {"t":"dbt docs: Creating metrics","u":"https://docs.getdbt.com/docs/build/metrics-overview"},
    {"t":"Looker docs: What is LookML?","u":"https://cloud.google.com/looker/docs/what-is-lookml"}
  ],
  "roles-data-map": [
    {"t":"dbt Labs: What is analytics engineering?","u":"https://www.getdbt.com/what-is-analytics-engineering"},
    {"t":"O*NET OnLine: Database Administrators (15-1242.00)","u":"https://www.onetonline.org/link/summary/15-1242.00"},
    {"t":"O*NET OnLine: Data Scientists (15-2051.00)","u":"https://www.onetonline.org/link/summary/15-2051.00"}
  ],
  "roles-software-map": [
    {"t":"O*NET OnLine: Software Developers (15-1252.00)","u":"https://www.onetonline.org/link/summary/15-1252.00"},
    {"t":"Google SRE book: Introduction","u":"https://sre.google/sre-book/introduction/"},
    {"t":"CNCF TAG App Delivery: Platforms white paper","u":"https://tag-app-delivery.cncf.io/whitepapers/platforms/"}
  ],
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "aks-pod-identity-to-workload-id": [
    {"t":"Microsoft Learn: Use Microsoft Entra Workload ID with AKS","u":"https://learn.microsoft.com/en-us/azure/aks/workload-identity-overview"},
    {"t":"Microsoft Learn: Migrate from pod-managed identity to workload identity","u":"https://learn.microsoft.com/en-us/azure/aks/workload-identity-migrate-from-pod-identity"},
    {"t":"Azure Workload Identity project docs","u":"https://azure.github.io/azure-workload-identity/docs/"}
  ],
  "ai-gpu-fleet-operations": [
    {"t":"NVIDIA DCGM: Diagnostics","u":"https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/dcgm-diagnostics.html"},
    {"t":"NVIDIA: Xid Errors","u":"https://docs.nvidia.com/deploy/xid-errors/index.html"},
    {"t":"Slurm: slurm.conf (HealthCheckProgram)","u":"https://slurm.schedmd.com/slurm.conf.html"}
  ],
  "ai-neoclouds": [
    {"t":"NVIDIA DGX SuperPOD reference architecture","u":"https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/index.html"},
    {"t":"NVIDIA GB200 NVL72","u":"https://www.nvidia.com/en-us/data-center/gb200-nvl72/"}
  ],
  "career-recruiter-screen": [
    {"t":"Google Careers: How we hire","u":"https://www.google.com/about/careers/applications/how-we-hire/"},
    {"t":"Amazon Jobs: Interviewing at Amazon","u":"https://www.amazon.jobs/content/en/how-we-hire/interviewing-at-amazon"},
    {"t":"Google SRE book: Introduction","u":"https://sre.google/sre-book/introduction/"}
  ]
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "ai-build-llm-tool-interview": [
    {"t":"Claude docs: Tool use overview","u":"https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview"},
    {"t":"LangGraph docs: Overview","u":"https://docs.langchain.com/oss/python/langgraph/overview"},
    {"t":"OpenTelemetry: GenAI semantic conventions","u":"https://github.com/open-telemetry/semantic-conventions-genai"}
  ]
});
INFRA.refs = Object.assign(INFRA.refs || {}, {
  "k8s-interview-rapid-fire": [
    {"t":"Kubernetes docs: Debug Pods","u":"https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/"},
    {"t":"Kubernetes docs: Configure Liveness, Readiness and Startup Probes","u":"https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/"},
    {"t":"Kubernetes docs: Pod Quality of Service Classes","u":"https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/"}
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "gps-how-it-works": [
    {"t":"GPS.gov: Space Segment","u":"https://www.gps.gov/gps-space"},
    {"t":"GPS.gov: Control Segment","u":"https://www.gps.gov/control-segment"},
    {"t":"EUSPA: Galileo","u":"https://www.euspa.europa.eu/eu-space-programme/galileo"}
  ],
  "gps-trilateration": [
    {"t":"GPS.gov: GPS Accuracy","u":"https://www.gps.gov/gps-accuracy"},
    {"t":"ESA Navipedia: Positioning Error","u":"https://gssc.esa.int/navipedia/index.php/Positioning_Error"},
    {"t":"ESA Navipedia: Code Based Positioning (SPS)","u":"https://gssc.esa.int/navipedia/index.php/Code_Based_Positioning_(SPS)"}
  ],
  "gps-coordinates-datums": [
    {"t":"RFC 7946: The GeoJSON Format","u":"https://www.rfc-editor.org/rfc/rfc7946"},
    {"t":"PROJ: cs2cs","u":"https://proj.org/en/stable/apps/cs2cs.html"},
    {"t":"EPSG registry: EPSG:2039 Israel 1993 / Israeli TM Grid","u":"https://epsg.org/crs_2039/Israel-1993-Israeli-TM-Grid.html"}
  ],
  "gps-phone-fix": [
    {"t":"Android Developers: Request location updates","u":"https://developer.android.com/develop/sensors-and-location/location/request-updates"},
    {"t":"Android API reference: Location.getAccuracy","u":"https://developer.android.com/reference/android/location/Location#getAccuracy()"},
    {"t":"Apple Developer: Core Location","u":"https://developer.apple.com/documentation/corelocation"}
  ],
  "gps-errors-accuracy": [
    {"t":"GPS.gov: GPS Accuracy","u":"https://www.gps.gov/gps-accuracy"},
    {"t":"ESA Navipedia: Ionospheric Delay","u":"https://gssc.esa.int/navipedia/index.php/Ionospheric_Delay"},
    {"t":"ESA Navipedia: Multipath","u":"https://gssc.esa.int/navipedia/index.php/Multipath"}
  ],
  "nav-routing": [
    {"t":"OSRM API documentation","u":"https://project-osrm.org/docs/v5.24.0/api/"},
    {"t":"Geisberger et al.: Contraction Hierarchies (WEA 2008)","u":"https://doi.org/10.1007/978-3-540-68552-4_24"},
    {"t":"Valhalla: Turn-by-turn API reference","u":"https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/"}
  ],
  "nav-map-matching-eta": [
    {"t":"Newson & Krumm: Hidden Markov Map Matching Through Noise and Sparseness","u":"https://www.microsoft.com/en-us/research/publication/hidden-markov-map-matching-noise-sparseness/"},
    {"t":"OSRM API: match service","u":"https://project-osrm.org/docs/v5.24.0/api/#match-service"},
    {"t":"Valhalla: Map matching API reference","u":"https://valhalla.github.io/valhalla/api/map-matching/api-reference/"}
  ],
  "nav-dead-reckoning": [
    {"t":"PX4 docs: Using the ECL EKF","u":"https://docs.px4.io/main/en/advanced_config/tuning_the_ecl_ekf.html"},
    {"t":"Kalman (1960): A New Approach to Linear Filtering and Prediction Problems","u":"https://doi.org/10.1115/1.3662552"},
    {"t":"ROS: robot_localization","u":"https://docs.ros.org/en/noetic/api/robot_localization/html/index.html"}
  ],
  "gnss-rtk-ppp": [
    {"t":"ESA Navipedia: Real Time Kinematics","u":"https://gssc.esa.int/navipedia/index.php/Real_Time_Kinematics"},
    {"t":"ESA Navipedia: Precise Point Positioning","u":"https://gssc.esa.int/navipedia/index.php/Precise_Point_Positioning"},
    {"t":"IGS: Products","u":"https://igs.org/products/"}
  ],
  "gnss-jamming-spoofing": [
    {"t":"EASA SIB 2022-02R3: Global Navigation Satellite System Outage and Alterations","u":"https://www.easa.europa.eu/en/document-library/safety-information-bulletins/sib-no-2022-02r3"},
    {"t":"GPS.gov: Spectrum and Interference Issues","u":"https://www.gps.gov/spectrum-interference-issues"},
    {"t":"EUSPA: Galileo OSNMA","u":"https://www.gsc-europa.eu/galileo/services/galileo-open-service-navigation-message-authentication-osnma"}
  ],
  "gps-time-servers": [
    {"t":"GPS.gov: GPS and Telling Time","u":"https://www.gps.gov/gps-and-telling-time"},
    {"t":"chrony documentation","u":"https://chrony-project.org/documentation.html"},
    {"t":"AWS docs: Set the time reference on your EC2 instance","u":"https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/set-time.html"},
    {"t":"BIPM: CGPM 2026 Resolution 5 (UTC without leap seconds from 2027)","u":"https://www.bipm.org/en/cgpm-2026/resolution-5"}
  ],
  "location-platform-scale": [
    {"t":"H3 documentation","u":"https://h3geo.org/docs/"},
    {"t":"Redis: GEOSEARCH","u":"https://redis.io/docs/latest/commands/geosearch/"},
    {"t":"PostGIS: ST_DWithin","u":"https://postgis.net/docs/ST_DWithin.html"}
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "sre-screening-systems": [
    { t: "Linux Performance Analysis in 60,000 Milliseconds (Netflix TechBlog, Brendan Gregg)", u: "https://www.brendangregg.com/Articles/Netflix_Linux_Perf_Analysis_60s.pdf" },
    { t: "proc(5): process information pseudo-filesystem (man7.org)", u: "https://man7.org/linux/man-pages/man5/proc.5.html" },
    { t: "RFC 9110: HTTP Semantics, status codes", u: "https://www.rfc-editor.org/rfc/rfc9110.html#name-status-codes" }
  ],
  "sre-screening-production": [
    { t: "Google SRE Book: Service Level Objectives", u: "https://sre.google/sre-book/service-level-objectives/" },
    { t: "Kubernetes docs: Taints and Tolerations", u: "https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/" },
    { t: "Terraform docs: dynamic blocks", u: "https://developer.hashicorp.com/terraform/language/expressions/dynamic-blocks" }
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "k8s-cni-compared": [
    { t: "Kubernetes docs: Network Plugins", u: "https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/" },
    { t: "Flannel: backends (GitHub, flannel-io)", u: "https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md" },
    { t: "Calico docs: Determine best networking option", u: "https://docs.tigera.io/calico/latest/networking/determine-best-networking" },
    { t: "Cilium docs: Introduction to Cilium", u: "https://docs.cilium.io/en/stable/overview/intro/" }
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "dist-sys-rapid-fire": [
    { t: "Raft consensus algorithm (raft.github.io)", u: "https://raft.github.io/" },
    { t: "AWS Builders' Library: Timeouts, retries, and backoff with jitter", u: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/" },
    { t: "Google SRE Book: Addressing Cascading Failures", u: "https://sre.google/sre-book/addressing-cascading-failures/" }
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "lang-c-essentials": [
    {"t":"GCC manual: Program Instrumentation Options","u":"https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html"},
    {"t":"man7.org: errno(3)","u":"https://man7.org/linux/man-pages/man3/errno.3.html"},
    {"t":"cppreference: Undefined behavior (C)","u":"https://en.cppreference.com/w/c/language/behavior"}
  ],
  "lang-cpp-essentials": [
    {"t":"cppreference: RAII","u":"https://en.cppreference.com/w/cpp/language/raii"},
    {"t":"CMake tutorial","u":"https://cmake.org/cmake/help/latest/guide/tutorial/index.html"},
    {"t":"GCC libstdc++ manual: ABI policy and guidelines","u":"https://gcc.gnu.org/onlinedocs/libstdc++/manual/abi.html"}
  ],
  "lang-java-hands-on": [
    {"t":"Spring Boot: Actuator Endpoints","u":"https://docs.spring.io/spring-boot/reference/actuator/endpoints.html"},
    {"t":"Spring Boot: Efficient Container Images","u":"https://docs.spring.io/spring-boot/reference/packaging/container-images/efficient-images.html"},
    {"t":"Java Troubleshooting Guide: Diagnostic Tools","u":"https://docs.oracle.com/en/java/javase/21/troubleshoot/diagnostic-tools.html"}
  ],
  "lang-csharp-hands-on": [
    {"t":"Containerize a .NET app with dotnet publish","u":"https://learn.microsoft.com/en-us/dotnet/core/containers/sdk-publish"},
    {"t":"Options pattern in ASP.NET Core","u":"https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/options"},
    {"t":"Debug thread pool starvation","u":"https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-threadpool-starvation"}
  ],
  "lang-go-hands-on": [
    {"t":"Go: Organizing a Go module (official layout guide)","u":"https://go.dev/doc/modules/layout"},
    {"t":"Go: Diagnostics (profiling, tracing, debugging, runtime stats)","u":"https://go.dev/doc/diagnostics"},
    {"t":"Go 1.25 release notes (container-aware GOMAXPROCS)","u":"https://go.dev/doc/go1.25"}
  ],
  "ai-why-infiniband": [
    {"t":"NVIDIA docs: NCCL User Guide, environment variables","u":"https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html"},
    {"t":"NVIDIA docs: GPUDirect RDMA","u":"https://docs.nvidia.com/cuda/gpudirect-rdma/index.html"},
    {"t":"PyTorch docs: Distributed communication package (torch.distributed)","u":"https://docs.pytorch.org/docs/stable/distributed.html"}
  ],
  "ai-cloud-sre-failures": [
    {"t":"PyTorch docs: torchrun (elastic launch, restarts)","u":"https://docs.pytorch.org/docs/stable/elastic/run.html"},
    {"t":"NVIDIA docs: Xid errors","u":"https://docs.nvidia.com/deploy/xid-errors/index.html"},
    {"t":"NVIDIA DCGM documentation","u":"https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/index.html"}
  ],
  "lang-rust-essentials": [
    {"t":"The Rust Programming Language: What Is Ownership?","u":"https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html"},
    {"t":"The Rust Programming Language: References and Borrowing","u":"https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html"},
    {"t":"The Cargo Book: Guide","u":"https://doc.rust-lang.org/cargo/guide/"}
  ],
  "lang-rust-hands-on": [
    {"t":"Tokio tutorial: Spawning","u":"https://tokio.rs/tokio/tutorial/spawning"},
    {"t":"axum documentation (docs.rs)","u":"https://docs.rs/axum/latest/axum/"},
    {"t":"The Cargo Book: Profiles","u":"https://doc.rust-lang.org/cargo/reference/profiles.html"}
  ],
  "py-llm-agent-service": [
    {"t":"HTTPX: Timeouts (connect, read, write, pool)","u":"https://www.python-httpx.org/advanced/timeouts/"},
    {"t":"Pydantic: JSON Schema","u":"https://docs.pydantic.dev/latest/concepts/json_schema/"},
    {"t":"OpenTelemetry: Semantic conventions for generative AI spans","u":"https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.inference.md"}
  ]
});

INFRA.refs = Object.assign(INFRA.refs || {}, {
  "py-request-model": [
    {"t":"Gunicorn: Settings reference","u":"https://gunicorn.org/reference/settings/"},
    {"t":"Gunicorn: Design (sync, async and gthread workers)","u":"https://gunicorn.org/design/"},
    {"t":"Python docs: sys.setswitchinterval","u":"https://docs.python.org/3/library/sys.html#sys.setswitchinterval"}
  ],
  "py-env-isolation": [
    {"t":"Python docs: venv (Creation of virtual environments)","u":"https://docs.python.org/3/library/venv.html"},
    {"t":"PEP 668: Marking Python base environments as externally managed","u":"https://peps.python.org/pep-0668/"},
    {"t":"PEP 405: Python Virtual Environments","u":"https://peps.python.org/pep-0405/"}
  ],
  "go-http-server-internals": [
    {"t":"Go: net/http package","u":"https://pkg.go.dev/net/http"},
    {"t":"Go blog: Routing enhancements for Go 1.22","u":"https://go.dev/blog/routing-enhancements"},
    {"t":"Go: context package","u":"https://pkg.go.dev/context"}
  ],
  "go-runtime-in-containers": [
    {"t":"Go 1.25 release notes (container-aware GOMAXPROCS)","u":"https://go.dev/doc/go1.25"},
    {"t":"A Guide to the Go Garbage Collector","u":"https://go.dev/doc/gc-guide"},
    {"t":"Go blog: Container-aware GOMAXPROCS","u":"https://go.dev/blog/container-aware-gomaxprocs"}
  ],
  "jenkins-in-production": [
    {"t":"Jenkins: Controller Isolation","u":"https://www.jenkins.io/doc/book/security/controller-isolation/"},
    {"t":"Jenkins: Extending with Shared Libraries","u":"https://www.jenkins.io/doc/book/pipeline/shared-libraries/"},
    {"t":"Jenkins: Backing-up/Restoring Jenkins","u":"https://www.jenkins.io/doc/book/system-administration/backing-up/"}
  ],
  "k8s-on-bare-metal": [
    {"t":"Kubernetes docs: Node Shutdowns (non-graceful, out-of-service taint)","u":"https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/"},
    {"t":"Metal3 user guide: Bare Metal Operator","u":"https://book.metal3.io/bmo/introduction"},
    {"t":"Kubernetes docs: Highly Available Clusters with kubeadm","u":"https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/"}
  ],
  "obs-datadog-day-to-day": [
    {"t":"Datadog docs: Distributions","u":"https://docs.datadoghq.com/metrics/distributions/"},
    {"t":"Datadog docs: Configure Monitors","u":"https://docs.datadoghq.com/monitors/configuration/"},
    {"t":"Datadog docs: Kubernetes Prometheus and OpenMetrics collection","u":"https://docs.datadoghq.com/containers/kubernetes/prometheus/"}
  ],
  "devtools-for-developers": [
    {"t":"Command Line Interface Guidelines","u":"https://clig.dev/"},
    {"t":"Development Containers: Overview","u":"https://containers.dev/overview"},
    {"t":"Semantic Versioning 2.0.0","u":"https://semver.org/"}
  ],
  "oop-objects-classes": [
    {"t":"C# docs: Object-oriented programming","u":"https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/object-oriented/"},
    {"t":"TypeScript Handbook: Classes","u":"https://www.typescriptlang.org/docs/handbook/2/classes.html"},
    {"t":"C# docs: Equality comparisons","u":"https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/expressions/equality"}
  ],
  "oop-four-pillars": [
    {"t":"C# docs: Polymorphism","u":"https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/object-oriented/polymorphism"},
    {"t":"TypeScript Handbook: Classes (visibility, abstract)","u":"https://www.typescriptlang.org/docs/handbook/2/classes.html"},
    {"t":"Python tutorial: Classes","u":"https://docs.python.org/3/tutorial/classes.html"}
  ],
  "oop-interfaces-contracts": [
    {"t":"TypeScript Handbook: Type Compatibility","u":"https://www.typescriptlang.org/docs/handbook/type-compatibility.html"},
    {"t":"C# docs: Interfaces","u":"https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/interfaces"},
    {"t":"Python typing spec: Protocols","u":"https://typing.python.org/en/latest/spec/protocol.html"}
  ],
  "oop-composition-over-inheritance": [
    {"t":"Design Patterns (Gamma, Helm, Johnson, Vlissides): the book's page","u":"https://www.informit.com/store/design-patterns-elements-of-reusable-object-oriented-9780201633610"},
    {"t":"Effective Java, 3rd edition (Bloch): the book's page","u":"https://www.informit.com/store/effective-java-9780134685991"},
    {"t":"Martin Fowler: Designed Inheritance","u":"https://martinfowler.com/bliki/DesignedInheritance.html"}
  ],
  "code-coupling-cohesion": [
    {"t":"Martin Fowler: Reducing Coupling (IEEE Software)","u":"https://martinfowler.com/ieeeSoftware/coupling.pdf"},
    {"t":"The Paperboy, the Wallet, and the Law of Demeter (Demeter project)","u":"https://www2.ccs.neu.edu/research/demeter/demeter-method/LawOfDemeter/paper-boy/demeter.pdf"},
    {"t":"Martin Fowler: Tell Don't Ask","u":"https://martinfowler.com/bliki/TellDontAsk.html"}
  ],
  "api-vs-rest": [
    {"t":"RFC 9110: HTTP Semantics (methods, safe and idempotent)","u":"https://www.rfc-editor.org/rfc/rfc9110.html"},
    {"t":"Roy Fielding: Architectural Styles, chapter 5 (REST)","u":"https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm"},
    {"t":"Martin Fowler: Richardson Maturity Model","u":"https://martinfowler.com/articles/richardsonMaturityModel.html"}
  ],
  "app-layers": [
    {"t":"Martin Fowler: Presentation Domain Data Layering","u":"https://martinfowler.com/bliki/PresentationDomainDataLayering.html"},
    {"t":"Patterns of Enterprise Application Architecture: Service Layer","u":"https://martinfowler.com/eaaCatalog/serviceLayer.html"},
    {"t":"NestJS docs: Controllers","u":"https://docs.nestjs.com/controllers"}
  ],
  "mvc-mvvm": [
    {"t":"Patterns of Enterprise Application Architecture: Model View Controller","u":"https://martinfowler.com/eaaCatalog/modelViewController.html"},
    {"t":"Microsoft Learn: Overview of ASP.NET Core MVC","u":"https://learn.microsoft.com/en-us/aspnet/core/mvc/overview"},
    {"t":"Microsoft Learn: Model-View-ViewModel","u":"https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm"}
  ],
  "web-framework-choice": [
    {"t":"React docs: Render and Commit","u":"https://react.dev/learn/render-and-commit"},
    {"t":"Vue docs: Introduction","u":"https://vuejs.org/guide/introduction.html"},
    {"t":"Angular docs: Signals","u":"https://angular.dev/guide/signals"}
  ],
  "vue-deep": [
    {"t":"Vue docs: Reactivity in Depth","u":"https://vuejs.org/guide/extras/reactivity-in-depth.html"},
    {"t":"Vue docs: Reactivity Fundamentals","u":"https://vuejs.org/guide/essentials/reactivity-fundamentals.html"},
    {"t":"Vue docs: Composables","u":"https://vuejs.org/guide/reusability/composables.html"}
  ],
  "solid-srp-ocp": [
    {"t":"Robert C. Martin: The Single Responsibility Principle","u":"https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html"},
    {"t":"Robert C. Martin: The Open Closed Principle","u":"https://blog.cleancoder.com/uncle-bob/2014/05/12/TheOpenClosedPrinciple.html"},
    {"t":"TypeScript Handbook: Narrowing and exhaustiveness checking","u":"https://www.typescriptlang.org/docs/handbook/2/narrowing.html"}
  ],
  "solid-lsp-isp": [
    {"t":"Liskov and Wing: A Behavioral Notion of Subtyping (paper)","u":"https://www.cs.cmu.edu/~wing/publications/LiskovWing94.pdf"},
    {"t":"memcached docs: Basic text protocol (expiration time)","u":"https://docs.memcached.org/protocols/basic/"},
    {"t":".NET API: IList<T>","u":"https://learn.microsoft.com/en-us/dotnet/api/system.collections.generic.ilist-1"}
  ],
  "solid-dip-di": [
    {"t":".NET docs: Dependency injection (scope validation)","u":"https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview"},
    {"t":".NET docs: Service lifetimes","u":"https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/service-lifetimes"},
    {"t":"Martin Fowler: Inversion of Control Containers and the Dependency Injection pattern","u":"https://martinfowler.com/articles/injection.html"}
  ],
  "code-smells-refactoring": [
    {"t":"Refactoring catalog (refactoring.com)","u":"https://refactoring.com/catalog/"},
    {"t":"Martin Fowler: Code Smell","u":"https://martinfowler.com/bliki/CodeSmell.html"},
    {"t":"Martin Fowler: Definition Of Refactoring","u":"https://martinfowler.com/bliki/DefinitionOfRefactoring.html"}
  ],
  "oop-domain-modeling": [
    {"t":"Martin Fowler: Value Object","u":"https://martinfowler.com/bliki/ValueObject.html"},
    {"t":"Martin Fowler: Anemic Domain Model","u":"https://martinfowler.com/bliki/AnemicDomainModel.html"},
    {"t":"C# reference: Records","u":"https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/record"}
  ],
  "oop-under-the-hood": [
    {"t":"What's new in the .NET 10 runtime (devirtualization, stack allocation)","u":"https://learn.microsoft.com/en-us/dotnet/core/whats-new/dotnet-10/runtime"},
    {"t":"JEP 519: Compact Object Headers","u":"https://openjdk.org/jeps/519"},
    {"t":".NET runtime docs: Virtual Stub Dispatch","u":"https://github.com/dotnet/runtime/blob/main/docs/design/coreclr/botr/virtual-stub-dispatch.md"}
  ],
  "solid-tradeoffs": [
    {"t":"Martin Fowler: Yagni","u":"https://martinfowler.com/bliki/Yagni.html"},
    {"t":"Martin Fowler: Beck Design Rules","u":"https://martinfowler.com/bliki/BeckDesignRules.html"},
    {"t":"Google Engineering Practices: What to look for in a code review","u":"https://google.github.io/eng-practices/review/reviewer/looking-for.html"}
  ],
  "agents-mcp-skills-connectors-plugins": [
    {"t":"Claude Code docs: Extend Claude Code (features overview)","u":"https://code.claude.com/docs/en/features-overview"},
    {"t":"Agent Skills specification","u":"https://agentskills.io/specification"},
    {"t":"MCP docs: Architecture overview","u":"https://modelcontextprotocol.io/docs/learn/architecture"}
  ],
  "obs-logs-push-pull": [
    {"t":"Kubernetes docs: Logging Architecture","u":"https://kubernetes.io/docs/concepts/cluster-administration/logging/"},
    {"t":"Fluent Bit docs: Kubernetes filter","u":"https://docs.fluentbit.io/manual/pipeline/filters/kubernetes"},
    {"t":"Prometheus docs: Metric types","u":"https://prometheus.io/docs/concepts/metric_types/"}
  ],
  "home-lab-first-evening": [
    {"t":"kind docs: Quick Start","u":"https://kind.sigs.k8s.io/docs/user/quick-start/"},
    {"t":"kind docs: Configuration","u":"https://kind.sigs.k8s.io/docs/user/configuration/"},
    {"t":"Kubernetes docs: Deployments","u":"https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"}
  ],
  "yaml-for-infra": [
    {"t":"YAML 1.2.2 specification","u":"https://yaml.org/spec/1.2.2/"},
    {"t":"YAML 1.1: boolean type","u":"https://yaml.org/type/bool.html"},
    {"t":"yamllint documentation","u":"https://yamllint.readthedocs.io/en/stable/"}
  ],
  "dev-env-reproducible": [
    {"t":"Dev Container metadata reference","u":"https://containers.dev/implementors/json_reference/"},
    {"t":"Docker docs: Control startup order in Compose","u":"https://docs.docker.com/compose/how-tos/startup-order/"},
    {"t":"Docker docs: Compose services reference (healthcheck, depends_on)","u":"https://docs.docker.com/reference/compose-file/services/"}
  ],
  "net-vpn-wireguard": [
    {"t":"WireGuard: Quick Start","u":"https://www.wireguard.com/quickstart/"},
    {"t":"WireGuard: Conceptual overview (cryptokey routing)","u":"https://www.wireguard.com/"},
    {"t":"man7.org: wg-quick(8)","u":"https://man7.org/linux/man-pages/man8/wg-quick.8.html"}
  ],
  "golden-images-packer-cloud-init": [
    {"t":"Packer docs: HCL templates","u":"https://developer.hashicorp.com/packer/docs/templates/hcl_templates"},
    {"t":"Packer: Amazon EBS builder","u":"https://developer.hashicorp.com/packer/integrations/hashicorp/amazon/latest/components/builder/ebs"},
    {"t":"cloud-init docs: Boot stages","u":"https://docs.cloud-init.io/en/latest/explanation/boot.html"},
    {"t":"cloud-init docs: CLI commands","u":"https://docs.cloud-init.io/en/latest/reference/cli.html"}
  ],
  "dependency-updates-bots": [
    {"t":"Renovate docs: Configuration options","u":"https://docs.renovatebot.com/configuration-options/"},
    {"t":"GitHub docs: Dependabot options reference","u":"https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference"},
    {"t":"Semantic Versioning 2.0.0","u":"https://semver.org/"}
  ],
  "cloud-audit-logs": [
    {"t":"Azure Monitor: Activity log","u":"https://learn.microsoft.com/en-us/azure/azure-monitor/platform/activity-log"},
    {"t":"AWS CloudTrail: Working with CloudTrail event history","u":"https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html"},
    {"t":"Google Cloud: Cloud Audit Logs overview","u":"https://cloud.google.com/logging/docs/audit"}
  ],
  "ai-nlp-llm-map": [
    {"t":"Hugging Face LLM Course: Natural Language Processing and Large Language Models","u":"https://huggingface.co/learn/llm-course/chapter1/2"},
    {"t":"Mikolov et al.: Efficient Estimation of Word Representations in Vector Space","u":"https://arxiv.org/abs/1301.3781"},
    {"t":"pgvector: vector similarity search for Postgres","u":"https://github.com/pgvector/pgvector"}
  ],
  "ai-prompt-vs-training": [
    {"t":"Lester et al.: The Power of Scale for Parameter-Efficient Prompt Tuning","u":"https://arxiv.org/abs/2104.08691"},
    {"t":"Ouyang et al.: Training language models to follow instructions with human feedback","u":"https://arxiv.org/abs/2203.02155"},
    {"t":"Hu et al.: LoRA, Low-Rank Adaptation of Large Language Models","u":"https://arxiv.org/abs/2106.09685"}
  ],
  "aisec-protect-the-model": [
    {"t":"NIST AI 100-2 E2025: Adversarial Machine Learning, a Taxonomy","u":"https://csrc.nist.gov/pubs/ai/100/2/e2025/final"},
    {"t":"RAND: Securing AI Model Weights","u":"https://www.rand.org/pubs/research_reports/RRA2849-1.html"},
    {"t":"Carlini et al.: Stealing Part of a Production Language Model","u":"https://arxiv.org/abs/2403.06634"},
    {"t":"Anthropic: Detecting and preventing distillation attacks","u":"https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks"}
  ],
  "sec-ai-attackers": [
    {"t":"Anthropic: Countering misuse of AI, September 2026","u":"https://www.anthropic.com/threat-intelligence-report-september-2026"},
    {"t":"Anthropic: Disrupting an AI-orchestrated cyber espionage campaign","u":"https://www.anthropic.com/news/disrupting-AI-espionage"},
    {"t":"Google Threat Intelligence Group: AI-powered threats, May 2026","u":"https://blog.google/innovation-and-ai/infrastructure-and-cloud/google-cloud/google-threat-intelligence-group-report/"}
  ],
  "sec-ai-vuln-research": [
    {"t":"DARPA: AI Cyber Challenge results","u":"https://www.darpa.mil/news/2025/aixcc-results"},
    {"t":"Anthropic: Project Glasswing, an initial update","u":"https://www.anthropic.com/news/glasswing-initial-update"},
    {"t":"CERT Guide to Coordinated Vulnerability Disclosure","u":"https://certcc.github.io/CERT-Guide-to-CVD/"}
  ],
  "sec-ai-train-models": [
    {"t":"Microsoft Learn: Advanced technologies at the core of Microsoft Defender Antivirus","u":"https://learn.microsoft.com/en-us/defender-endpoint/adv-tech-of-mdav"},
    {"t":"Joyce et al.: EMBER2024, a Benchmark Dataset for Malware Classifiers","u":"https://arxiv.org/abs/2506.05074"},
    {"t":"Zhuo et al.: Training Language Model Agents to Find Vulnerabilities with CTF-Dojo","u":"https://arxiv.org/abs/2508.18370"},
    {"t":"Foundation-Sec-8B-Reasoning Technical Report","u":"https://arxiv.org/abs/2601.21051"}
  ]
});
