const {pages,insights,listings} = {
 "pages": {
  "factory": [
   "Token Factory",
   "Token Factory operations and commercialization.",
   "We help GPU operators find the right workloads, optimize inference and sell capacity to customers across markets. We call this combination of production and distribution a Token Factory.",
   1,
   [
    [
     "Find a workload",
     "Start with a prospective buyer’s model, traffic pattern, response targets and deployment region. A cluster size alone cannot tell you what a customer will pay for."
    ],
    [
     "Measure usable output",
     "Test representative prompts at peak concurrency. Separate cached input, uncached input and output. Count the throughput that meets the agreed latency and quality targets."
    ],
    [
     "Build the offer",
     "Choose a shared API or reserved capacity. Specify the billing unit, support boundaries, service levels and the party responsible for idle capacity."
    ],
    [
     "Run the service",
     "Track delivered volume, invoiced revenue, infrastructure cost and operational incidents together. Revisit the model mix when demand changes."
    ]
   ],
   "Plan a capacity review",
   "capacity",
   "Read the economics brief",
   "read/economics"
  ],
  "infrastructure": [
   "Infrastructure",
   "Choose the region before the hardware.",
   "A regional deployment starts with the customer’s location, data handling requirements and response targets. We help translate those constraints into a site and GPU specification.",
   3,
   [
    [
     "Site and power",
     "Confirm available power, rack density, cooling, network diversity and commissioning dates with the operator. Separate planned capacity from hardware ready for testing."
    ],
    [
     "Compute profile",
     "Compare GPU memory, interconnects, model precision and serving software against the target workload. Verify sustained performance before committing to a configuration."
    ],
    [
     "Regional delivery",
     "Identify who operates the cluster, who supports the customer in local hours and where requests and logs are processed. Confirm availability for each project."
    ],
    [
     "Evidence of availability",
     "A directory entry describes a facility. A capacity offer also needs an operator, quantity, availability window and date of verification."
    ]
   ],
   "Prepare a site brief",
   "site",
   "Explore capacity listings",
   "market"
  ],
  "models": [
   "Model Services",
   "Choose how your models run.",
   "Connect through a model API or scope a dedicated deployment. Start with workload shape, data location and the capacity you need at peak traffic.",
   0,
   [
    [
     "Shared API access",
     "For pilots and variable traffic, specify the model ID, region and peak tokens per minute. Confirm rate limits, input and output pricing, and cache terms for the chosen endpoint."
    ],
    [
     "Dedicated inference",
     "For predictable volume or isolation requirements, define reserved capacity, minimum term, scaling policy and acceptance criteria before pricing."
    ],
    [
     "Gateway operations",
     "Use the Token Console to access the existing gateway. Confirm model availability, permitted fallback regions and account entitlements before production use."
    ],
    [
     "Compare like for like",
     "Ask for the same model version, prompt mix and service window across proposals. Compare time to first token, output speed, successful requests and cost per completed task."
    ]
   ],
   "Request inference pricing",
   "inquiry",
   "Open Token Console",
   "console"
  ],
  "enterprise": [
   "Enterprise AI",
   "Bring AI into a working process.",
   "We’re developing application partnerships for teams that need local integration, operational support and measurable results. Start with a narrowly defined pilot.",
   2,
   [
    [
     "Coding agents",
     "Agree on a set of repository tasks, permissions and review rules. Evaluate accepted changes, test pass rate and inference cost per accepted task."
    ],
    [
     "Customer operations",
     "Choose one language and service queue. Test grounded answers, escalation to a person and case resolution against an agreed baseline."
    ],
    [
     "Knowledge workflows",
     "Define data permissions, source citations and approval steps. Test whether staff can verify answers without exposing material outside their role."
    ],
    [
     "Pilot handover",
     "Identify the application owner, integration partner, evaluation set and support hours. Agree on acceptance criteria before discussing scale."
    ]
   ],
   "Scope an AI pilot",
   "pilot",
   "Explore partnerships",
   "partners"
  ],
  "partners": [
   "Partners",
   "Build a regional inference service together.",
   "We bring operators, model teams and application partners together around a specific customer requirement. Choose the contribution you can make and the support you need.",
   1,
   [
    [
     "Data centers and GPU operators",
     "Share a region, hardware profile, available capacity and commissioning window. We can scope a workload test and discuss responsibility for utilization and operations."
    ],
    [
     "Model and engineering teams",
     "Specify supported hardware, licensing boundaries, benchmark conditions and deployment requirements. Agree how performance will be reproduced."
    ],
    [
     "Application and channel partners",
     "Describe the customer task, service territory, buying process and local support capability. Start with a joint customer brief."
    ],
    [
     "Research and evaluation partners",
     "Propose a technical study or a report for Insights Lab. Define attribution, language, geographic scope and publication rights before release."
    ]
   ],
   "Propose a partnership",
   "partnership",
   "Browse Market Connect",
   "market"
  ],
  "company": [
   "Company",
   "About Token Ocean",
   "Token Ocean is a global partner for Token Factory operations and commercialization. We bring together compute providers, model engineers and distribution partners to turn GPU capacity into inference services that AI teams can buy and deploy.",
   0,
   [
    [
     "What we do",
     "We source infrastructure, adapt and optimize models, and deliver inference through shared APIs or dedicated deployments. We help customers select a region and agree on service levels, operating responsibilities and pricing."
    ],
    [
     "How we work",
     "A project begins with a target workload. Together with the customer and delivery partners, we define a performance test, a pricing unit and operating responsibilities. Those decisions shape the service proposal."
    ],
    [
     "Why regional delivery matters",
     "A model can reach customers around the world. Each deployment still needs a location, a support team and clear boundaries for data processing. We agree on those details for each project."
    ],
    [
     "Research and collaboration",
     "Our work on Token Factory economics and the inference supply chain informs how we evaluate projects. We are expanding our work with enterprise application teams and local delivery partners."
    ]
   ],
   "Talk to our team",
   "contact",
   "Visit Insights Lab",
   "insights"
  ]
 },
 "insights": [
  [
   "economics",
   "White papers",
   "What does a GPU cluster actually earn?",
   "Token Ocean · White paper brief",
   "Factory operations",
   "Start with the volume customers will pay for. Peak throughput is only one input to the model.",
   [
    "Set the service boundary",
    "Specify a model version, prompt mix, output length and response target. Measure sustained throughput under that load. Count only completed work that meets the target."
   ],
   [
    "Separate production from sales",
    "Estimate operating hours, then model the share of usable capacity that customers actually purchase. Keep production limits and sales utilization separate to avoid counting downtime twice."
   ],
   [
    "Test the margin",
    "Calculate revenue by billing class. Subtract the cost of compute, facilities, connectivity, engineering and support. Stress test the result against lower contract prices and changes in the workload."
   ],
   [
    1,
    2
   ]
  ],
  [
   "chain",
   "Industry reports",
   "Who delivers an inference request?",
   "Token Ocean · Joint research brief",
   "Supply chain",
   "A buyer sees one endpoint. Behind it, several businesses share responsibility for a successful response.",
   [
    "The capacity owner",
    "The site operator supplies power, cooling and connectivity. The cluster owner makes GPU resources available. The two parties may have different maintenance responsibilities."
   ],
   [
    "The inference operator",
    "The engineering team adapts the model, sets batching and cache policies, and measures service quality under real demand."
   ],
   [
    "The distribution partner",
    "The commercial team packages capacity, reconciles usage and coordinates customer support. A usable service agreement identifies the party accountable at each handover."
   ],
   [
    0,
    1,
    3
   ]
  ],
  [
   "benchmarks",
   "Model evaluations",
   "How to compare model benchmarks",
   "Token Ocean · Evaluation guide",
   "Model services",
   "Two benchmark scores are useful only when the underlying tasks match the buying decision.",
   [
    "Match the test",
    "Check the exact model version, language, context length and tool access. Record any differences in scoring or sampling settings."
   ],
   [
    "Repeat a representative task",
    "Use the same permitted inputs across candidate endpoints. Measure success and latency together, including any retries."
   ],
   [
    "Read the economics",
    "Divide total inference spend by successful tasks. For a third-party evaluation, consult its original methodology, publication date and license."
   ],
   [
    0,
    3
   ]
  ],
  [
   "regional",
   "Perspectives",
   "Global models, regional inference",
   "Token Ocean · Forum perspective",
   "Regional delivery",
   "Model distribution can span markets while inference operations remain local.",
   [
    "Start with demand",
    "A regional cluster needs customers whose reliability, response time or processing requirements justify dedicated operations."
   ],
   [
    "Choose the boundary",
    "Define where the model runs, where prompts and logs can go, and what happens during a regional outage. Document exceptions before offering failover."
   ],
   [
    "Name the operator",
    "The local partner needs a defined role in commissioning, incident response and account support. Test the support model alongside the endpoint."
   ],
   [
    1,
    2,
    3
   ]
  ],
  [
   "atlas",
   "Industry maps",
   "An operator’s guide to the inference supply chain",
   "Token Ocean · Industry map",
   "Supply chain",
   "Follow four handovers from a powered site to an enterprise workflow.",
   [
    "Site to cluster",
    "Confirm power and rack availability, then check memory, storage and networking against the model’s serving plan."
   ],
   [
    "Cluster to service",
    "An inference operator tests throughput and latency. A distributor agrees on volume, support and billing terms."
   ],
   [
    "Service to application",
    "The application owner verifies results on the customer’s task and defines how errors reach the support team."
   ],
   [
    1,
    2
   ]
  ],
  [
   "ai-index",
   "Think tanks",
   "The 2026 AI Index Report",
   "Stanford HAI · Original source",
   "Industry data",
   "Explore the publisher’s analysis of developments in AI.",
   null,
   null,
   null,
   [],
   "https://hai.stanford.edu/ai-index/2026-ai-index-report"
  ],
  [
   "mlperf",
   "Model evaluations",
   "MLPerf Inference Datacenter",
   "MLCommons · Original source",
   "Benchmarks",
   "Consult the benchmark owner for test scenarios, submissions and methodology.",
   null,
   null,
   null,
   [],
   "https://mlcommons.org/benchmarks/inference-datacenter/"
  ]
 ],
 "listings": [
  [
    "Demand",
    "as",
    "Software company",
    "Coding agent inference",
    "An application team wants to compare shared and dedicated inference for bursts of repository work.",
    "Describe supported context lengths, caching options and how you would run a representative test."
  ],
  [
    "Supply",
    "eu",
    "Data center operator",
    "Regional GPU capacity",
    "An operator is looking for a partner to deploy models and distribute inference services.",
    "Outline your target workloads, model deployment approach and operating responsibilities."
  ],
  [
    "Supply",
    "sa",
    "Infrastructure provider",
    "High-density hosting",
    "A facility team is considering a partner for liquid-cooled inference capacity.",
    "Describe the cooling interface, connectivity needs and commissioning steps."
  ],
  [
    "Demand",
    "eu",
    "Business services company",
    "Multilingual support pilot",
    "A service team is assessing multilingual agents for a single queue.",
    "Explain how you measure resolution quality and handle escalation."
  ],
  [
    "Demand",
    "na",
    "Developer platform",
    "Model API distribution",
    "A platform is reviewing inference access for several developer tools.",
    "Summarize deployment choices, usage reporting and how you handle load spikes."
  ],
  [
    "Supply",
    "af",
    "Regional telecom operator",
    "Data center connectivity",
    "A carrier offers to assess network and hosting options for a regional deployment.",
    "Outline the connection types, redundancy and local support you need."
  ],
  [
    "Demand",
    "oc",
    "Enterprise software company",
    "Isolated model deployment",
    "A software team is evaluating a dedicated inference environment for document workflows.",
    "Describe endpoint isolation, data handling and handover for local operations."
  ],
  [
    "Supply",
    "as",
    "Model engineering studio",
    "Inference optimization",
    "An engineering group is seeking workloads to test on different accelerator platforms.",
    "Share the model family, workload type and performance criteria without customer data."
  ],
  [
    "Supply",
    "na",
    "GPU operator",
    "Managed inference capacity",
    "A regional operator is looking for a commercial partner for reserved inference services.",
    "Describe the model category and distribution channel, without naming customers."
  ],
  [
    "Demand",
    "sa",
    "Cloud integrator",
    "Regional language services",
    "An integrator needs language model inference for regional customer support.",
    "Outline supported languages and how you test local response times."
  ],
  [
    "Demand",
    "af",
    "Digital services company",
    "Voice and text inference",
    "A team is evaluating regional speech processing and text inference for service agents.",
    "Describe the speech pipeline, supported languages and testing method."
  ],
  [
    "Supply",
    "oc",
    "Managed services provider",
    "Local operations partner",
    "An operations provider offers deployment support and incident coordination.",
    "Describe the expertise and support handover you need."
  ]
]
};
