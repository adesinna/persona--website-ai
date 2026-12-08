export const profile = {
  name: "Emmanuel Adesina",
  role: "Site Reliability Engineer",
  company: "Google",
  location: "Toronto, Ontario, Canada",
  email: "sinaemmanuelca@gmail.com",
  github: "https://github.com/adesinna",
  linkedin: "https://www.linkedin.com/in/emmanuel-sina/",
};

export const metrics = [
  { value: 60, suffix: "%", decimals: 0, label: "Faster incident triage with AI agent skills" },
  { value: 99.9, suffix: "%", decimals: 1, label: "Uptime held against service SLOs" },
  { value: 40, suffix: "%", decimals: 0, label: "Reduction in deployment time" },
  { value: 15, suffix: "%", decimals: 0, label: "Cloud cost saved via autoscaling" },
];

export type Focus = { icon: "shield" | "grid" | "spark" | "chart"; title: string; text: string };

export const focusAreas: Focus[] = [
  { icon: "shield", title: "Reliability & Security", text: "On-call, incident response, postmortems, SLOs and monthly vulnerability audits." },
  { icon: "grid", title: "Platform Engineering", text: "Kubernetes across GKE, EKS and AKS, with Helm, Argo CD and Terraform." },
  { icon: "spark", title: "AI Automation", text: "Agentic workflows with Claude and Gemini that remove toil from operations." },
  { icon: "chart", title: "Capacity Planning", text: "Forecasting growth and provisioning for peaks like Black Friday and Cyber Monday." },
];

export type Role = {
  title: string;
  org: string;
  period: string;
  current?: boolean;
  education?: boolean;
  /** Bullet points; text wrapped in **double asterisks** is emphasised. */
  points?: string[];
  summary?: string;
  tags?: string[];
};

export const journey: Role[] = [
  {
    title: "Site Reliability Engineer",
    org: "Google Canada",
    period: "Feb 2026 — Present",
    current: true,
    points: [
      "Write AI agent skills that triage on-call tickets and incidents, **cutting incident triage time by 60%**.",
      "Lead the migration of a core data layer off a legacy service onto modern infrastructure, removing a long-standing overload on IAM.",
      "Audit production for security vulnerabilities monthly, drive every fix to completion, and use AI agents to triage new findings fast.",
      "Plan and provision large-scale compute capacity, forecasting organic and inorganic growth including Black Friday and Cyber Monday peaks.",
      "Serve on the on-call rotation — responding to pages, debugging to root cause, driving mitigation and postmortems.",
      "Put safe practices in place for production changes, with a clear audit trail of who changed what.",
    ],
    tags: ["GCP", "AI Agents", "Incident Response", "Capacity Planning", "IAM"],
  },
  {
    title: "IT Ops Engineer / Cloud Engineer",
    org: "TD Bank, Canada",
    period: "Oct 2025 — Feb 2026",
    points: [
      "Built and deployed the **new payment service on GKE**, managing workloads and debugging problems in Kubernetes.",
      "Supported GKE clusters on the on-call rotation, finding root causes to keep business-critical payment flows running.",
      "Helped secure the Kubernetes clusters and payment platform in a regulated banking environment.",
    ],
    tags: ["GKE", "Kubernetes", "Payments", "Security"],
  },
  {
    title: "Site Reliability Engineer / DevOps Engineer",
    org: "Polom · Remote",
    period: "May 2021 — Jul 2025",
    points: [
      "Designed a scalable **multi-cloud Kubernetes platform** across EKS, AKS and GKE, deploying containerised microservices with Helm.",
      "Set up cluster autoscaling tied to real-time traffic, **cutting cloud costs by 15%**.",
      "Built CI/CD with GitHub Actions, Jenkins and GitLab, using Maven, Nexus and SonarQube — **40% faster deployments**.",
      "Automated AWS provisioning with Terraform and configuration with Ansible for consistent environments.",
      "Set up Prometheus and Grafana monitoring and alerting, **holding 99.9% uptime** against SLOs.",
      "Automated routine operational tasks with Python and Bash, reducing manual work and errors.",
    ],
    tags: ["AWS", "Azure", "Terraform", "Helm", "Prometheus", "CI/CD"],
  },
  {
    title: "Master of Science, Mathematics",
    org: "University of Ibadan",
    period: "2021",
    education: true,
    summary:
      "The foundation: rigorous problem-solving, modelling and analysis — skills I now apply to forecasting capacity and reasoning about distributed systems.",
  },
];

export const skills: { group: string; items: string[] }[] = [
  { group: "SRE & Reliability", items: ["On-call", "Incident response", "Postmortems", "SLIs / SLOs", "Capacity planning", "Service migration", "Vulnerability mgmt"] },
  { group: "AI & Automation", items: ["Agentic workflows", "AI agent skills", "Claude", "Gemini", "Prompt design", "Python automation"] },
  { group: "Cloud", items: ["GCP", "AWS · EC2 · S3 · Lambda · RDS · ECR", "Azure"] },
  { group: "Containers", items: ["Kubernetes", "GKE", "EKS", "AKS", "Docker", "Helm", "Argo CD"] },
  { group: "IaC & CI/CD", items: ["Terraform", "Ansible", "GitHub Actions", "Jenkins", "GitLab CI/CD", "Git"] },
  { group: "Observability", items: ["Prometheus", "Grafana", "OpenTelemetry", "Cloud Monitoring"] },
  { group: "Languages & Data", items: ["Python", "Bash", "SQL", "MySQL", "PostgreSQL", "Redis", "Cloud SQL"] },
  { group: "Systems & Networking", items: ["Linux", "Ubuntu", "CentOS", "Red Hat", "TCP/IP", "DNS", "Load balancing"] },
];

export const certifications: { badge: string; kind: "k8s" | "gcp" | "aws"; name: string; issuer: string }[] = [
  { badge: "CKA", kind: "k8s", name: "Certified Kubernetes Administrator", issuer: "CNCF · Linux Foundation · 2025" },
  { badge: "CKAD", kind: "k8s", name: "Certified Kubernetes Application Developer", issuer: "CNCF · Linux Foundation · 2025" },
  { badge: "ACE", kind: "gcp", name: "Google Associate Cloud Engineer", issuer: "Google Cloud · 2025" },
  { badge: "SAA", kind: "aws", name: "AWS Solutions Architect – Associate", issuer: "Amazon Web Services · 2024" },
];
