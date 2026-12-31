export const profile = {
  name: "Emmanuel Adesina",
  role: "Site Reliability Engineer",
  company: "Google",
  location: "Toronto, Ontario, Canada",
  email: "sinaemmanuelca@gmail.com",
  github: "https://github.com/adesinna",
  linkedin: "https://www.linkedin.com/in/emmanuel-sina/",
  /** Shown on the page and given to Rick. */
  yearsExperience: 5,
  /**
   * Rick's career summary. The current role, years of experience and certifications are added to it
   * from the data in this file, so they don't need repeating here.
   */
  summary:
    "Keeps Google-scale production reliable and secure through on-call, incident response, capacity planning and service migrations. Builds AI agent skills and agentic workflows that cut incident triage time and remove manual work. Before Google, built and deployed a payment service on GKE at TD Bank.",
};

export const metrics = [
  { value: 60, suffix: "%", decimals: 0, label: "Faster incident triage with AI agent skills" },
  { value: 99.9, suffix: "%", decimals: 1, label: "Uptime held against service SLOs" },
  { value: 40, suffix: "%", decimals: 0, label: "Reduction in deployment time" },
  { value: 15, suffix: "%", decimals: 0, label: "Cloud cost saved via autoscaling" },
];

/** Life outside work: rendered in "About me" and shared with Rick. */
export const personal = {
  heritage: "Nigerian by birth, living in Canada",
  story:
    "I'm Nigerian, and I now call Canada home. I carry both with me: the drive and warmth I grew up with, and the curiosity that brought me halfway across the world. Away from the pager, my mind tends to wander to the same place it always has: hard problems with elegant answers.",
  interests: [
    {
      symbol: "∑",
      title: "Mathematics",
      text: "My first love and the subject of my M.Sc. I still enjoy a good proof, and I still believe most messy problems have a clean idea hiding inside them.",
    },
    {
      symbol: "⚛",
      title: "Physics",
      text: "Endlessly curious about how the universe works, from the quantum world to the laws that hold everything together.",
    },
    {
      symbol: "♞",
      title: "Chess",
      text: "Calculation, patience and pattern recognition: the same instincts a 3 a.m. incident calls for, played out on 64 squares.",
    },
    {
      symbol: "♥",
      title: "Liverpool FC",
      text: "A devoted Red through every high and low. Whatever the score, You'll Never Walk Alone.",
    },
  ],
};

export type Metric = (typeof metrics)[number];
/** An area of work, shown with the result it is best known for. */
export type Focus = { title: string; text: string; metric: Metric };

export const focusAreas: Focus[] = [
  { title: "Reliability and security", text: "On-call, incident response, postmortems, SLOs and monthly vulnerability audits.", metric: metrics[1] },
  { title: "AI automation", text: "Agentic workflows with Claude and Gemini that remove toil from operations.", metric: metrics[0] },
  { title: "Platform engineering", text: "Kubernetes across GKE, EKS and AKS, with Helm, Argo CD, Terraform and CI/CD.", metric: metrics[2] },
  { title: "Capacity planning", text: "Forecasting growth and provisioning for peaks like Black Friday and Cyber Monday.", metric: metrics[3] },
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
    org: "CostOptix (remote)",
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
  { group: "Cloud", items: ["GCP", "AWS (EC2, S3, Lambda, RDS, ECR)", "Azure"] },
  { group: "Containers", items: ["Kubernetes", "GKE", "EKS", "AKS", "Docker", "Helm", "Argo CD"] },
  { group: "IaC & CI/CD", items: ["Terraform", "Ansible", "GitHub Actions", "Jenkins", "GitLab CI/CD", "Git"] },
  { group: "Observability", items: ["Prometheus", "Grafana", "OpenTelemetry", "Cloud Monitoring"] },
  { group: "Languages & Data", items: ["Python", "Bash", "SQL", "MySQL", "PostgreSQL", "Redis", "Cloud SQL"] },
  { group: "Systems & Networking", items: ["Linux", "Ubuntu", "CentOS", "Red Hat", "TCP/IP", "DNS", "Load balancing"] },
];

export type Certification = {
  badge: string;
  kind: "k8s" | "gcp" | "aws";
  name: string;
  issuer: string;
  /** Credly badge URL (falls back to the LinkedIn profile if not set). */
  url?: string;
};

export const certifications: Certification[] = [
  { badge: "CKA", kind: "k8s", name: "Certified Kubernetes Administrator", issuer: "CNCF and Linux Foundation, 2025", url: "https://www.credly.com/badges/ecb5f224-bdbc-4793-b959-380c6468b982/public_url" },
  { badge: "CKAD", kind: "k8s", name: "Certified Kubernetes Application Developer", issuer: "CNCF and Linux Foundation, 2025", url: "https://www.credly.com/badges/961ddc53-6c9e-4ae9-ba0b-c7ea7ae996a9/public_url" },
  { badge: "ACE", kind: "gcp", name: "Google Associate Cloud Engineer", issuer: "Google Cloud, 2025", url: "https://www.credly.com/badges/1e490985-3488-499a-8717-236c85b5d08c/public_url" },
  { badge: "SAA", kind: "aws", name: "AWS Solutions Architect – Associate", issuer: "Amazon Web Services, 2024", url: "https://www.credly.com/badges/7c24acda-cb28-499c-ab96-2797058f7aab/public_url" },
];
