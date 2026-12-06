# KATALOG SKILL RESMI — anthropics/claude-plugins-official (D122-G)

Sumber: repo `anthropics/claude-plugins-official` (marketplace plugin resmi
Anthropic), diunduh sebagai **arsip tarball** ke `~/workspace/skill_review/cpo/`
dan dibaca sebagai data — **tidak ada plugin yang dipasang dari katalog ini**.
Snapshot katalog: **2026-12-02**, diekstrak dari `.claude-plugin/marketplace.json`
(316 plugin terdaftar) + folder `plugins/` dan `external_plugins/` repo.

## Cara memakai katalog ini

Katalog ini adalah **salah satu sumber** mekanisme Permintaan Skill (D119-G),
berdiri **setara** dengan GitHub open-source dan rak skill yang sudah terpasang
(`~/workspace/custom-skills/` — K-Dense, EGM, unslop, UI/UX Pro Max).
**Aturan seleksi skill R&D bersifat NETRAL SUMBER** (ditetapkan user,
2026-12-02 22:46 WIB): katalog resmi Anthropic TIDAK didahulukan dan tidak
ada urutan prioritas berdasarkan asal sumber. Agen R&D boleh mengambil dari
rak katalog Anthropic maupun GitHub open-source secara setara; bila ada
beberapa skill yang hampir mirip untuk kebutuhan yang sama, R&D WAJIB
membandingkannya secara head-to-head — kualitas isi/metode, pemeliharaan
repo, lisensi, kesesuaian dengan aturan proyek, dan bukti uji terukur bila
memungkinkan — lalu memasang yang TERBAIK secara objektif berdasarkan
kualitas. Peringkat ditentukan kualitas, bukan asal sumber.
Label relevansi di bawah adalah penilaian awal R&D dari
**nama + kategori + deskripsi resmi plugin saja** — bukan dari memasang atau
menjalankan pluginnya. Label bukan putusan adopsi: adopsi tetap lewat mekanisme
D119-G (verifikasi isi, uji terukur, putusan beralasan bukti, jalur aman).

## Cara menyegarkan katalog

Unduh ulang arsip repo sebagai data (tarball codeload, tanpa installer),
ekstrak `.claude-plugin/marketplace.json` yang baru, lalu bangun ulang dokumen
ini dari berkas itu dan catat tanggal snapshot baru + selisih jumlah plugin
di CHANGELOG. Penilaian label untuk plugin baru mengikuti kriteria yang sama:
RELEVAN = mengisi peran/mekanisme bernama yang hidup di sistem ini hari ini;
MUNGKIN = berdekatan/bertumpang tindih sebagian atau menunggu kebutuhan;
TIDAK = domain, platform, atau layanan yang tidak dipakai sistem ini.

## Ringkasan label: 13 RELEVAN · 26 MUNGKIN · 277 TIDAK

## RELEVAN (13)

| Plugin | Kategori | Tujuan (satu baris, dari deskripsi resmi) | Alasan relevansi |
|---|---|---|---|
| agent-sdk-dev | development | Development kit for working with the Claude Agent SDK | Kit pengembangan Claude Agent SDK — referensi R&D saat merancang dan menilai kemampuan agen sistem ini. |
| claude-code-setup | productivity | Analyze codebases and recommend tailored Claude Code automations such as hooks, skills, MCP servers, and subagents. | Menganalisis basis kode lalu merekomendasikan otomasi (hooks, skill, MCP, subagen) — bahan langsung untuk mekanisme Permintaan Skill dan perbaikan sistem. |
| claude-md-management | productivity | Tools to maintain and improve CLAUDE.md files - audit quality, capture session learnings, and keep project memory current. | Audit dan pemeliharaan berkas instruksi/memori proyek — sejajar dengan pengelolaan piagam agen dan dokumen memori proyek ini. |
| code-review | productivity | Automated code review for pull requests using multiple specialized agents with confidence-based scoring to filter false positives | Review kode multi-agen dengan skor keyakinan untuk menyaring positif palsu — pola yang sama dengan peran Verification Gate. |
| code-simplifier | productivity | Agent that simplifies and refines code for clarity, consistency, and maintainability while preserving functionality. | Menyederhanakan dan merapikan kode tanpa mengubah fungsi — menjaga pipeline deterministik tetap terbaca dan terpelihara. |
| feature-dev | development | Comprehensive feature development workflow with specialized agents for codebase exploration, architecture design, and quality review | Alur pengembangan fitur menyeluruh (eksplorasi basis kode, desain arsitektur, review kualitas) — sejajar Pipeline Siklus Pengembangan Fitur multi-agen proyek. |
| frontend-design | development | Create distinctive, production-grade frontend interfaces with high design quality. | Antarmuka frontend produksi yang menghindari estetika AI generik — pendamping agen Frontend QA untuk Space, bersama unslop dan UI/UX Pro Max. |
| mcp-server-dev | development | Skills for designing and building MCP servers that work seamlessly with Claude. | Panduan merancang dan membangun MCP server — proyek memelihara konektor kustom dan jalur MCP untuk datanya. |
| playwright | testing | Browser automation and end-to-end testing MCP server by Microsoft. | Otomasi browser dan pengujian end-to-end dari Microsoft — jalur QA Mode Pengguna; proyek sudah menguji Playwright + axe-core (Entri 42-G). |
| plugin-dev | development | Comprehensive toolkit for developing Claude Code plugins. | Toolkit mengembangkan plugin (hooks, integrasi MCP, commands, agents) — relevan untuk pengembangan sistem agen dan skill proyek. |
| pr-review-toolkit | productivity | Comprehensive PR review agents specializing in comments, tests, error handling, type design, code quality, and code simplification | Agen review spesialis (komentar, tes, penanganan error, desain tipe, kualitas kode) — memperkaya daftar periksa Verification Gate dan Diagnostics. |
| security-guidance | security | Security review for Claude-generated code. | Review keamanan kode buatan agen (peringatan pola + review diff) — mendukung aturan keras proyek soal kredensial dan keamanan rantai pasok. |
| skill-creator | development | Create new skills, improve existing skills, and measure skill performance. | Membuat skill baru, memperbaiki skill lama, dan mengukur kinerja skill — inti mekanisme Permintaan Skill (D119-G) dan Lapis S. |

## Status akhir 13 kategori RELEVAN — sesudah perbandingan head-to-head (2026-12-02, D123-G)

Setiap kategori di atas sudah dibandingkan dengan kompetitor GitHub open-source
menurut Aturan Seleksi Netral (D122-G) dan diputuskan status akhirnya.
Dokumen penuh: `PERBANDINGAN_SKILL_13_KATEGORI_2026-12-02.md`.

| Plugin | Status akhir | Pemenang / keterangan |
|---|---|---|
| agent-sdk-dev | TIDAK DIPASANG | Proyek tidak memakai Claude Agent SDK — tidak ada objek kerja. |
| claude-code-setup | TIDAK DIPASANG | Fungsi saran otomasi sudah dijalankan R&D lewat Mekanisme Permintaan Skill (D119-G) dengan tata kelola lebih ketat. |
| claude-md-management | SUDAH TERCAKUP | egm-drift-report (D121-G) + disiplin DECISIONS/CHANGELOG/LEARNING_DIGEST; proyek tidak memakai CLAUDE.md. |
| code-review | TERPASANG — GitHub menang | mattpocock/skills `code-review` → `custom-skills/code-review/` (Verification Gate). Versi Anthropic terkunci PR GitHub. |
| code-simplifier | TERPASANG — GitHub menang | addyosmani/agent-skills `code-simplification` → `custom-skills/code-simplification/` (Computation). Versi Anthropic berstandar JavaScript/React. |
| feature-dev | SUDAH TERCAKUP | Alur langkah proyek + egm-brainstorm/draft/review + Human Gate + Verification Gate; spec-kit & superpowers kalah kesesuaian (pemilik proses). |
| frontend-design | SUDAH TERCAKUP | unslop (D120-G) + ui-ux-pro-max (D104-G) yang terpasang lebih dalam; Impeccable kuat sebagai alat eksekutabel, lemah sebagai dokumen. |
| mcp-server-dev | TERPASANG — Anthropic menang | `custom-skills/mcp-server-dev/` (R&D); cakupan penyebaran + OAuth tak tertandingi mcp-builder. |
| plugin-dev | TERPASANG — Anthropic menang | `custom-skills/plugin-dev/` (R&D); tidak ada kompetitor GitHub sejenis. |
| pr-review-toolkit | TERPASANG SEBAGIAN — Anthropic menang | Hanya `silent-failure-hunter` + `pr-test-analyzer` → `custom-skills/pr-review-toolkit/` (Diagnostics Supervisor + Verification Gate); 4 agen lain tidak dipasang. |
| skill-creator | TERPASANG — Anthropic menang | `custom-skills/skill-creator/` (R&D); menambal celah metode menulis + menguji skill dengan bukti. |
| playwright | SUDAH TERCAKUP | Venv Playwright 1.65.3 + axe-core 4.10.2 teruji proyek; entri katalog Anthropic hanya konfigurasi server MCP `@latest`, bukan skill. |
| security-guidance | TERPASANG (dokumen saja) — Anthropic menang | `custom-skills/security-guidance/` (Verification Gate + Diagnostics Supervisor); hanya `patterns.py` sebagai daftar periksa, seluruh hook data mati. |

## MUNGKIN (26)

| Plugin | Kategori | Tujuan (satu baris, dari deskripsi resmi) |
|---|---|---|
| chrome-devtools-mcp | development | Control and inspect a live Chrome browser from your coding agent. |
| coderabbit | productivity | Your code review partner. |
| commit-commands | productivity | Commands for git commit workflows including commit, push, and PR creation |
| context7 | development | Upstash Context7 MCP server for up-to-date documentation lookup. |
| deepeval | development | Skills for adding DeepEval evaluations, tracing, datasets, Confident AI reports, and iterative improvement loops to AI applications. |
| duckdb-skills | database | DuckDB-powered skills for Claude Code: read any data file, attach and query DuckDB databases, search DuckDB/DuckLake docs, search past session logs, and… |
| exa | productivity | Exa AI web search, deep research, and content extraction. |
| github | productivity | Official GitHub MCP server for repository management. |
| growthbook | testing | A suite of agent skills for the full GrowthBook feature flag and experimentation lifecycle. |
| hookify | productivity | Easily create custom hooks to prevent unwanted behaviors by analyzing conversation patterns or from explicit instructions. |
| langfuse | monitoring | Skills for working with Langfuse, the open-source LLM engineering platform for tracing, prompt management, and evaluation. |
| langfuse-observability | monitoring | Langfuse observability plugin for Claude Code — captures and exports traces, spans, and session telemetry from Claude Code to Langfuse for LLM monitoring,… |
| mattpocock-skills | development | Matt Pocock's agent skills for real engineering — grilling, spec/ticket flows, TDD, code review, domain modelling and more. |
| mlflow | monitoring | Skills for tracing, evaluating, and improving AI agents with MLflow. |
| modern-web-guidance | development | Keep your coding agent up to date with the latest web best practices |
| playground | development | Creates interactive HTML playgrounds — self-contained single-file explorers with visual controls, live preview, and prompt output with copy button. |
| project-artifact | productivity | Generate and publish a living project status page — overview & success criteria, the workstream sequence, and next steps — as a shareable claude.ai artifact… |
| pyright-lsp | development | Python language server (Pyright) for type checking and code intelligence |
| ralph-loop | development | Interactive self-referential AI loops for iterative development, implementing the Ralph Wiggum technique. |
| remember | — | Continuous memory for Claude Code. |
| semgrep | security | Semgrep catches security vulnerabilities in real-time and guides Claude to write secure code from the start. |
| serena | development | Semantic code analysis MCP server providing intelligent code understanding, refactoring suggestions, and codebase navigation through language server… |
| session-report | productivity | Generate an explorable HTML report of Claude Code session usage — tokens, cache efficiency, subagents, skills, and the most expensive prompts — from local… |
| sourcegraph | development | Code search and understanding across codebases. |
| superpowers | development | Superpowers teaches Claude brainstorming, subagent driven development with built in code review, systematic debugging, and red/green TDD. |
| typescript-lsp | development | TypeScript/JavaScript language server for enhanced code intelligence |

## TIDAK (277)

| Plugin | Kategori | Tujuan (satu baris, dari deskripsi resmi) |
|---|---|---|
| 42crunch-api-security-testing | security | Automate API security directly in Claude Code with 42Crunch - automatically audit OpenAPI specs, detect vulnerabilities aligned with OWASP API Security… |
| activecampaign | productivity | Marketing automation, CRM, and email marketing powered by ActiveCampaign. |
| adobe-for-creativity | design | Harness Adobe's creative AI-powered tools to edit images, automate design workflows, and bring creative visions to life — from background removal to… |
| agentforce-adlc | development | Agentforce Agent Development Life Cycle — author, discover, scaffold, deploy, test, and optimize .agent files |
| ai-plugins | — | Set up endorctl and use Endor Labs to scan, prioritize, and fix security risks across your software supply chain |
| aikido | — | Aikido Security scanning for Claude Code — SAST, secrets, and IaC vulnerability detection powered by the Aikido MCP server. |
| airtable | productivity | Airtable is the database and operations layer for your agents — whether running product, marketing, sales, ops, HR, or a custom business app. |
| airwallex-agentos | productivity | Bring Airwallex's global financial infrastructure to Claude. |
| aiven | database | Easily deploy managed PostgreSQL (pg), Kafka, OpenSearch, Clickhouse and other databases, streaming and apps. |
| alloydb | database | Create, connect, and interact with an AlloyDB for PostgreSQL database and data. |
| alloydb-omni | database | Create, connect, and interact with an AlloyDB Omni database and data. |
| altimate-code | database | Delegates dbt and warehouse work to altimate-code, a specialized CLI agent with 100+ purpose-built data tools (SQL analysis, column-level lineage, dbt… |
| amazon-location-service | location | Guide developers through adding maps, places search, geocoding, routing, and other geospatial features with Amazon Location Service, including… |
| amazon-selling-partner | productivity | Connect your Amazon Seller Central account to Claude. |
| amd-skills | development | AMD's verified Agent Skills in one plugin: route image/audio through local AI on Ryzen AI, serve LLMs on AMD Instinct GPUs with vLLM, optimize inference… |
| amplitude | monitoring | Use Amplitude as an expert analyst — instrument Amplitude, discover product opportunities, analyze charts, create dashboards, manage experiments, and… |
| apollo | productivity | Prospect, enrich leads, load outreach sequences, and query sales analytics with Apollo.io — one-click MCP server integration for Claude Code and Cowork. |
| apollo-skills | development | Apollo GraphQL agent skills for Claude Code — Apollo Client, Server, Federation, Connectors, Router, Rover CLI, iOS, Kotlin, and the Apollo MCP server. |
| appwrite | development | Appwrite tools for Claude Code, including SDK skills, Appwrite MCP servers, and deployment commands. |
| asana | productivity | Asana project management integration. |
| astronomer-data-agents | development | Data engineering for Apache Airflow and Astronomer. |
| atlan | — | Atlan data catalog plugin for Claude Code. |
| atlassian | productivity | Connect to Atlassian products including Jira and Confluence. |
| atlassian-twg-cli | productivity | Teamwork Graph CLI is Atlassian's agent-first interface to your entire work context: Jira issues, Confluence pages, Bitbucket PRs, along with your connected… |
| atomic-agents | development | Comprehensive development workflow for building AI agents with the Atomic Agents framework. |
| auth0 | security | Enterprise-grade auth, easy to implement. |
| aws-agents | development | Build, deploy, and operate AI agents on AWS. |
| aws-agents-for-devsecops | development | Investigate incidents, review code and execute UAT for release readiness, scan code for vulnerabilities, and run penetration tests with AWS DevOps Agent and… |
| aws-amplify | development | Build full-stack apps with AWS Amplify Gen 2 using guided workflows for authentication, data models, storage, GraphQL APIs, and Lambda functions. |
| aws-core | development | Build, deploy, and operate applications on AWS. |
| aws-data-analytics | development | Data lake, analytics, and ETL workflows with S3 Tables, AWS Glue, and Athena. |
| aws-serverless | development | Design, build, deploy, test, and debug serverless applications with AWS Serverless services. |
| aws-startup-advisor | development | Personalized AWS guidance built on patterns from 350,000+ startups. |
| aws-transform | migration | Migrate, modernize, and upgrade codebases to AWS. |
| azure | deployment | Transform Claude into an Azure expert. |
| azure-cosmos-db-assistant | database | Expert assistant for Azure Cosmos DB — data modeling, query optimization, performance tuning, and best practices. |
| azure-sql-developer | database | Agent skills for Azure SQL Developer, the Azure SQL Database engine running locally in a container. |
| base44 | development | Build and deploy Base44 full-stack apps with CLI project management and JavaScript/TypeScript SDK development skills |
| bigdata-com | database | Official Bigdata.com plugin providing financial research, analytics, and intelligence tools powered by Bigdata MCP. |
| bigquery-data-analytics | database | Connect, query, and generate data insights for BigQuery datasets and data. |
| blackrock-advisor-center-plugin | productivity | BlackRock Advisor Center 360° skills for financial advisors: portfolio review, opportunity and fund-health checks, guided benchmark selection, guided… |
| boltz | development | Predict structures, screen molecules and proteins, and design binders with Boltz from Claude Code. |
| box | productivity | Work with your Box content directly from Claude Code — search files, organize folders, collaborate with your team, and use Box AI to answer questions,… |
| brightdata-plugin | — | Web scraping, Google search, structured data extraction, and MCP server integration powered by Bright Data. |
| browser-use | automation | Give Claude a real browser — your Chrome or a Browser Use Cloud browser. |
| build-with-wordpress | — | Craft production-grade WordPress sites and applications. |
| buildkite | development | Official Buildkite skills for Claude Code, Cursor, and other AI coding agents — pipelines, migration, preflight, agent runtime, CLI, and API |
| canva | design | Create, edit, review, resize, and brand-check Canva designs with the Canva MCP server. |
| carbone-skill | productivity | Official Carbone skill — complete templating language reference covering tags, loops, conditions, formatters, aggregators, and all output formats (DOCX,… |
| carta-cap-table | productivity | Carta Cap Table plugin — skills and hooks for querying cap tables, grants, SAFEs, 409A valuations, waterfall scenarios, and more |
| carta-crm | productivity | Manage the Carta CRM conversationally — search, add, update, and enrich investors, companies, contacts, deals, notes, and fundraisings via the Carta CRM MCP… |
| carta-investors | productivity | Carta Investors plugin — skills for querying investor data, performance benchmarks, regulatory reporting, AGM deck generation, brand extraction, and more… |
| catalyst-by-zoho | development | Official Claude Code plugin for Catalyst by Zoho — full-stack serverless cloud platform. |
| cds-mcp | development | AI-assisted development of SAP Cloud Application Programming Model (CAP) projects. |
| champion-kit | productivity | Help Claude Code champions run hackathons and office hours, find patterns worth sharing, help teammates climb the steps of AI adoption, and write a… |
| chronograph-gp | productivity | Portfolio monitoring, valuations and analytics for private-capital GP teams using the Chronograph connector: portfolio-company one-pagers, fund quarterly… |
| chronograph-lp | productivity | Portfolio monitoring and analytics for private-capital LP teams using the Chronograph connector: cashflow forecasting, commitment pacing, look-through… |
| circle-skills | development | Ship stablecoin apps faster. |
| circleback | productivity | Circleback conversational context integration. |
| ckeditor | development | Install, configure, and integrate CKEditor 5 (free and premium) in any JavaScript project. |
| clangd-lsp | development | C/C++ language server (clangd) for code intelligence |
| claude-security | security | Find and fix vulnerabilities before attackers exploit them. |
| clay | productivity | Work with Clay from Claude Code: set up and sign in to the clay CLI, query and analyze Clay tables, search Clay's GTM database for people and companies,… |
| clickhouse | database | Connect Claude to your ClickHouse Cloud databases. |
| clickhouse-best-practices | database | 28 best practice rules for ClickHouse schema design, query optimization, and data ingestion — prioritized by impact |
| cloud-sql-mysql | database | Connect and interact with a Cloud SQL for MySQL database and data. |
| cloud-sql-postgresql | database | Create, connect, and interact with a Cloud SQL for PostgreSQL database and data. |
| cloud-sql-sqlserver | database | Connect to Cloud SQL for SQL Server |
| cloudflare | deployment | Skills for the Cloudflare developer platform: Workers, Durable Objects, Agents SDK, MCP servers, Wrangler CLI, and web performance. |
| cloudinary | — | Use Cloudinary directly in Claude. |
| cockroachdb | database | Connect Claude Code directly to your CockroachDB clusters for hands-on database work — explore schemas, write optimized SQL, debug queries, and manage… |
| code-modernization | development | Guided modernization for any legacy codebase: start with /modernize, get an assessment, an interactive map, the business rules mined from the code, and a… |
| codspeed | development | CodSpeed is the all-in-one performance testing toolkit. |
| confidence | development | Access Confidence feature flags, experiments, and migration tools directly from Claude Code. |
| crowdsec | security | Operational skill for installing, configuring, operating, and debugging CrowdSec (cscli, LAPI/CAPI, hub, bouncers, WAF/AppSec) across bare-metal, Docker,… |
| crowdstrike-falcon-foundry | security | CrowdStrike Falcon Foundry development skills for building cybersecurity applications on the Falcon platform. |
| crowdstrike-falcon-fusion | security | CrowdStrike Falcon Fusion skills for authoring, deploying, and executing Fusion workflows. |
| csharp-lsp | development | C# language server for code intelligence |
| cwc-makers | productivity | Onboard a Code-with-Claude Makers Cardputer with one /maker-setup command — clones the build-with-claude repo, flashes UIFlow firmware, and installs the… |
| dash0 | monitoring | OpenTelemetry observability for Claude Code sessions. |
| data | development | Data engineering for Apache Airflow and Astronomer. |
| data-agent-kit | development | This plugin provides a specialized suite of skills for data engineers and database practitioners working on Google Cloud. |
| data-engineering | — | Data engineering plugin - warehouse exploration, pipeline authoring, Airflow integration |
| databases-on-aws | database | Expert database guidance for the AWS database portfolio. |
| databricks | database | Databricks skills for the CLI, Apps, Lakebase, Model Serving, Lakeflow Jobs, Spark Declarative Pipelines, Declarative Automation Bundles (DABs), and… |
| datadog | monitoring | Use Datadog directly in Claude Code through a preconfigured Datadog MCP server. |
| datahub-skills | database | DataHub development and interaction toolkit with connector planning, PR review, catalog search, metadata enrichment, lineage tracing, data quality… |
| dataproc | database | Manage Dataproc clusters and jobs. |
| datarobot-agent-skills | development | DataRobot skills for AI/ML workflows — model training, deployment, predictions, feature engineering, monitoring, explainability, data preparation, App… |
| dataverse | database | Agent skills for building on, analyzing, and managing Microsoft Dataverse — with Dataverse MCP, PAC CLI, and Python SDK. |
| deploy-on-aws | deployment | Deploy applications to AWS with architecture recommendations, cost estimates, and IaC deployment. |
| desktop-commander | productivity | MCP server for terminal commands, process management, and file operations across text, code, PDF, DOCX, Excel, images, and structured data. |
| discord | productivity | Discord messaging bridge with built-in access control. |
| dominodatalab | development | Full Domino Data Lab platform support — workspaces, jobs, model deployment, experiment tracking, GenAI tracing, Spark/Ray/Dask, and app deployment for data… |
| dropbox | productivity | The Dropbox plugin for Claude connects your Dropbox files directly to Claude, so you can search, organize, save generated content, and create sharing links… |
| duende-skills | security | Duende development skills and agents for Claude Code — covering OAuth/OIDC protocols, IdentityServer, token management, ASP.NET Core… |
| dynatrace | monitoring | Dynatrace observability skills: DQL query patterns, application and infrastructure monitoring, log analysis, problem investigation, and incident response… |
| explanatory-output-style | learning | Adds educational insights about implementation choices and codebase patterns (mimics the deprecated Explanatory output style) |
| expo | development | Official Expo skills for building, deploying, upgrading, and debugging React Native apps with Expo. |
| fakechat | development | Localhost web chat for testing the channel notification flow. |
| fastly-agent-toolkit | — | Fastly development tools and platform skills |
| fiftyone | — | Build high-quality datasets and computer vision models. |
| figma | design | Figma design platform integration. |
| firebase | database | Google Firebase MCP integration. |
| firecrawl | development | Web scraping and crawling powered by Firecrawl. |
| firestore-native | database | Connect and interact with Firestore databases, collections, and documents. |
| forge-skills | development | Forge-focused skills and MCP configuration for Atlassian Forge: scaffold and deploy apps (forge create, templates, dev spaces), build Teamwork Graph… |
| fullstory | monitoring | Connect Claude to Fullstory to query behavioral analytics, session replays, and customer experience insights. |
| gc-ai | productivity | Work in your GC AI legal knowledge base from Claude: upload documents, run review playbooks, and ask questions grounded in your own files, all as you. |
| gitkraken | development | Gives Claude access to your real Git and project context: commits, branches, pull requests, and issues across every repo you work in. |
| gitlab | productivity | GitLab DevOps platform integration. |
| google-cloud-storage | deployment | Official Google Cloud Storage (GCS) plugin. |
| gopls-lsp | development | Go language server for code intelligence and refactoring |
| govtribe | productivity | Government contracting research and capture workflows in Claude: opportunity and pipeline briefs, bid/no-bid and competitor analysis, price-to-win and… |
| grafana-assistant | monitoring | Skills and rules for developing and using the Grafana Assistant app and CLI. |
| grafana-cloud-mcp | monitoring | Hosted MCP server for AI-assisted Grafana Cloud observability — no local installation required. |
| grafana-mcp | monitoring | MCP server for AI-assisted Grafana dashboard, datasource, alerting, and incident management. |
| greptile | development | AI code review agent for GitHub and GitLab. |
| honeycomb | monitoring | Skills, agents, and workflows for Honeycomb observability — query patterns, production investigations, SLOs, OpenTelemetry instrumentation, and Beeline… |
| hostinger | deployment | Deploy, manage and monitor your Hostinger services directly from Claude Code. |
| hubspot-sales | productivity | Run your HubSpot sales workflow directly from Claude. |
| huggingface-skills | development | Build, train, evaluate, and use open source AI models, datasets, and spaces. |
| hunter | productivity | Find and verify professional email addresses, search contacts by domain, and enrich company data -- directly in Claude. |
| hyperframes | design | HyperFrames by HeyGen. |
| idmp-plugin | development | TDengine IDMP plugin with packaged skills for discovery, schema inspection, and safe operational workflows. |
| imessage | productivity | iMessage messaging bridge with built-in access control. |
| incident-io | monitoring | Work with incident.io from Claude: respond to and investigate incidents, check on-call schedules and escalations, and author the runbooks, skills and… |
| informatica-for-claude-platform | database | Governed catalog discovery for Informatica Intelligent Data Management Cloud (CDGC): find tables, columns, files, glossary terms and policies across the… |
| intercom | productivity | Intercom integration for Claude Code. |
| intuit-quickbooks | productivity | QuickBooks business insights and actions: financial health briefings across P&L, cash flow, balance sheet and A/R, industry benchmarking, payroll cost… |
| jdtls-lsp | development | Java language server (Eclipse JDT.LS) for code intelligence |
| jfrog | security | Use the JFrog Platform from Claude Code: Artifactory repos and artifacts, security findings and exposures, Catalog package safety and downloads, workflows… |
| knowledge-catalog | database | Connect to Knowledge Catalog to discover, manage, monitor, and govern data and AI artifacts across your data platform |
| kotlin-lsp | development | Kotlin language server for code intelligence |
| laravel-boost | development | Laravel development toolkit MCP server. |
| leadfeeder | productivity | Turn website visitor signals into pipeline with Leadfeeder: daily visitor briefs, visitor company research, buyer and contact discovery, personalised… |
| learn-with-coursera | learning | Turn any learning intent into a personalized Coursera experience. |
| learning-output-style | learning | Interactive learning mode that requests meaningful code contributions at decision points (mimics the unshipped Learning output style) |
| legalzoom | productivity | Attorney guidance and legal tools for business and personal needs. |
| linear | productivity | Linear issue tracking integration. |
| linq-alpha | productivity | LinqAlpha financial research in Claude: guided setup for the LinqAlpha connector, capability-based source selection for fundamentals, estimates,… |
| liquid-lsp | development | LSP integration for Shopify Liquid templates via the Shopify CLI theme language server. |
| liquid-skills | development | Liquid language fundamentals, CSS/JS/HTML coding standards, and WCAG accessibility patterns for Shopify themes |
| logfire | monitoring | Add Logfire observability to Python applications with auto-instrumentation for FastAPI, httpx, asyncpg, SQLAlchemy, and more |
| logrocket | monitoring | Connect Claude Code to LogRocket to query session replays, metrics, issues, and user behavior using natural language. |
| looker | database | Connect to Looker and interact with your data using LookML. |
| lovable | development | Build, iterate on, deploy, and manage Lovable apps from Claude Code. |
| lua-lsp | development | Lua language server for code intelligence |
| lumen | development | Precise local semantic code search via MCP. |
| lusha | productivity | Prospect, enrich, and build call-ready lead lists using Lusha's B2B intelligence platform — verified phone numbers, company signals, and lookalike targeting. |
| mapbox | location | Mapbox skills and MCP servers for building location-aware applications with AI. |
| math-olympiad | math | Solve competition math (IMO, Putnam, USAMO) with adversarial verification that catches what self-verification misses. |
| math-proof | math | Two skills for hard mathematics problems, each ending in a self-contained proof.md: /math-proof:solo has the session work the problem itself in stages with… |
| mcp-apps | development | Skills for creating MCP Apps with the MCP Apps SDK |
| mcp-tunnels | development | Connect Claude to a private MCP server through an Anthropic MCP tunnel. |
| mercadopago | development | Mercado Pago full-product integration toolkit. |
| mergify | development | Skills for the Mergify CLI: manage merge queues, stacked pull requests, Test Insights (flaky tests, quarantine), merge protections, and Mergify… |
| microsoft-docs | development | Access official Microsoft documentation, API references, and code samples for Azure, .NET, Windows, and more. |
| migration-to-aws | development | Plan a migration from Google Cloud Platform (and OpenAI/Gemini AI workloads) to AWS. |
| mintlify | development | Build beautiful documentation sites with Mintlify. |
| miro | design | Secure access to Miro boards. |
| monday-crm | productivity | Run your monday CRM in plain language. |
| mongodb | database | Official Claude plugin for MongoDB (MCP Server + Skills). |
| mongodb-atlas | database | Connect to MongoDB Atlas clusters only through the Atlas Managed MCP Server. |
| neon | database | Manage your Neon projects and databases with the neon-postgres agent skill and the Neon MCP Server. |
| netlify-skills | development | Netlify platform skills for Claude Code — functions, edge functions, blobs, database, image CDN, forms, config, CLI, frameworks, caching, AI gateway, and… |
| netsuite-ai-companion | productivity | Guides AI assistants that use the NetSuite AI Connector: tool-selection order, output formatting, NetSuite domain knowledge, multi-subsidiary and currency… |
| netsuite-finance-analyst | productivity | Director-level finance analysis on live NetSuite data: financial reporting, period close, variance, aging and reconciliation reviews, cash reporting, and… |
| netsuite-suitecloud | development | Develop NetSuite SuiteCloud solutions with SuiteScript, SDF, and best practices: SuiteScript records and upgrades, SDF objects, roles and permissions, UIF… |
| newrelic | monitoring | New Relic observability intelligence for Claude Code. |
| nightvision | — | Skills for working with NightVision, a DAST and API Discovery platform that finds exploitable vulnerabilities in web applications and REST APIs |
| nimble | — | Nimble web data toolkit — search, extract, map, crawl the web and work with structured data agents |
| noibu | monitoring | Built for ecommerce, the Noibu plugin bridges the gap between customer experience and revenue by connecting Claude directly to your store's session, error,… |
| notion | productivity | Notion workspace integration. |
| nvidia-skills | development | Find the right NVIDIA skill for GPU acceleration, CUDA, AI agents, data loading, training, inference, robotics, Physical AI, Omniverse, simulation, and… |
| oracle-ai-data-platform-workbench-databricks-migrator | development | Drive the Oracle AI Data Platform (AIDP) Databricks Migration Toolkit in natural language. |
| oracle-ai-data-platform-workbench-engineer-agent | development | Oracle AI Data Platform (AIDP) Workbench engineer agent for Claude Code — a 37-skill agent that operates the full Spark/Delta lakehouse in natural language. |
| oracle-ai-data-platform-workbench-spark-connectors | development | Oracle AI Data Platform Workbench Spark connectors for Claude Code. |
| oracledb | database | Connect, query, and interact with Oracle Databases and their data. |
| outputai | development | Output.ai workflow development toolkit for Claude Code. |
| pagerduty | monitoring | Enhance code quality and security through PagerDuty risk scoring and incident correlation. |
| paypal | development | PayPal development plugin for Claude — integrate payments, subscriptions, invoices, disputes, and more using PayPal's APIs and MCP server |
| pendo-analytics | productivity | Bring Pendo product analytics into Claude Code: account health, feature adoption, session replay lookup and triage, feedback analysis, and data-informed… |
| pendo-guides | productivity | Create production-ready Pendo in-app guides (walkthroughs, announcements, alerts, polls, promotions) as HTML/CSS/JS from a short intake conversation, using… |
| pendo-orchestrate | productivity | Create, configure and edit draft Pendo Orchestrate email journeys, including multi-email and conditional split flows, via the Pendo connector. |
| php-lsp | development | PHP language server (Intelephense) for code intelligence |
| pigment | productivity | Analyze business data and build custom Pigment models, metrics, and boards through natural language. |
| pinecone | database | Pinecone vector database integration. |
| pixeltable | development | Build multimodal AI applications with Pixeltable -- tables, computed columns, embedding search, UDFs, tool-calling agents, and 25+ AI provider integrations. |
| planetscale | database | An authenticated hosted MCP server that accesses your PlanetScale organizations, databases, branches, schema, and Insights data. |
| posthog | monitoring | Access PostHog analytics, feature flags, experiments, error tracking, and insights directly from Claude Code. |
| postiz | — | Social media automation CLI for scheduling posts, managing integrations, uploading media, and tracking analytics across 28+ platforms including X, LinkedIn,… |
| postman | development | Work with Postman from your agent: bootstrap a repo's Postman setup, mock an API before it's implemented, run collection and governance checks in CI,… |
| preset-cli-skills | development | Preset CLI skills for explicit shell, scripting, and CI/CD workflows driven by the `sup` CLI (PyPI package `superset-sup`). |
| prisma | — | Prisma MCP integration for Postgres database management, schema migrations, SQL queries, and connection string management. |
| pydantic-ai | development | Write accurate Pydantic AI code from the start. |
| qdrant-skills | database | Agent skills for Qdrant vector search covering scaling, performance optimization, search quality, monitoring, deployment, model migration, version upgrades,… |
| qodo | development | Bring Qodo's codebase intelligence, coding standards, and code review into your coding agent. |
| qodo-standards | development | Optional Qodo rules discovery and standards administration workflows. |
| qt-development-skills | development | Agentic engineering skills for Qt software development — Qt C++/QML code review, QML coding, and Qt C++/QML code documentation. |
| quarkus-agent | development | MCP server for AI coding agents to create, manage, and interact with Quarkus applications. |
| railway | deployment | Deploy and manage apps, databases, and infrastructure on Railway. |
| rc | development | Configure RevenueCat projects, apps, products, entitlements, and offerings directly from Claude Code. |
| receipts | productivity | A personal Claude Code impact report for justifying your usage to a manager or a self-review: what you shipped, which projects it went to, and each… |
| redis-development | database | Redis development best practices — data structures, query engine, vector search, caching, and performance optimization |
| render | deployment | Deploy, debug, and monitor applications on Render. |
| resend | development | Agent skills for working with Resend to send and receive emails — email API integration, agent inbox, CLI, React Email components, and deliverability best… |
| revenuecat | development | Configure RevenueCat projects, apps, products, entitlements, and offerings directly from Claude Code. |
| rill | development | Skills for developing and querying projects in the Rill business intelligence platform |
| rootly | monitoring | Full-lifecycle incident management: deploy safety, incident response, on-call management, and retrospectives. |
| ruby-lsp | development | Ruby language server for code intelligence and analysis |
| runway-api | design | Get guidance for integrating video, image and audio generation with the Runway API and official SDKs. |
| rust-analyzer-lsp | development | Rust language server for code intelligence and analysis |
| sagemaker-ai | development | Build, train, and deploy AI models with deep AWS AI/ML expertise brought directly into your coding assistants, covering the surface area of Amazon SageMaker AI. |
| salesforce-development | development | Build Salesforce apps and agents using these core building blocks: metadata, Apex, deploy/retrieve, security, reporting, and generated… |
| sanity | development | Sanity content platform integration with MCP server, agent skills, and slash commands. |
| sap-cds-mcp | development | AI-assisted development of SAP Cloud Application Programming Model (CAP) projects. |
| sap-hana-cli | database | 150+ SAP HANA database tools for AI assistants. |
| sap-mdk-server | development | MCP server for SAP Mobile Development Kit (MDK). |
| sap-ux-fiori-tools | development | MCP server and skills for SAP Fiori development. |
| save-to-spotify | productivity | Create polished audio episodes with TTS narration, rich timelines, cover images, and save them to Spotify via the save-to-spotify CLI. |
| scandit-sdk | development | AI agent skills for integrating the Scandit Data Capture SDK — product selection, documentation, and implementation guides for barcode scanning, ID capture,… |
| sentry | monitoring | Sentry error monitoring integration. |
| sentry-cli | monitoring | Skills for using the Sentry CLI to interact with Sentry from the command line |
| servicenow-sdk | development | Create, edit, and deploy ServiceNow applications with the Fluent SDK effortlessly through Claude AI. |
| setup-agent-analytics | development | Detect AI agents in your codebase and instrument them with Pendo Agent Analytics via the best-fit path: Python SDK, TypeScript SDK, client-side… |
| setup-mcp-agent-analytics | development | Detect an MCP server's language (Python, TypeScript or Go) and instrument it with the matching Pendo SDK so MCP tool calls flow into Pendo Agent Analytics. |
| shippo | productivity | Shippo connects you to USPS, UPS, FedEx, DHL, and 40+ carriers, so you can handle a shipment end to end right inside Claude. |
| shopify-ai-toolkit | development | Shopify's AI Toolkit provides 18 development skills for building on the Shopify platform, covering documentation search, API schema access, GraphQL and… |
| slack | productivity | Slack workspace integration. |
| snowflake-cortex-code | development | Automatically route Snowflake prompts from Claude Code to Cortex Code for execution. |
| sonarqube | security | Automatically enforce SonarQube code quality and security in the agent coding loop — 7,000+ rules, secrets scanning, agentic analysis, and quality gates… |
| sonatype-guide | security | Sonatype Guide MCP server for software supply chain intelligence and dependency security. |
| spanner | database | Connect and interact with Spanner data using natural language. |
| spotify-ads-api | productivity | Manage Spotify ad campaigns with natural language. |
| stackhawk-api | security | Query the StackHawk platform API for security posture reporting, findings analysis, and app management. |
| stackhawk-hawkscan | security | Configure, run, and interpret HawkScan DAST results inside Claude Code. |
| streaming-skills-plugin | development | Skills for streaming application developers, covering Kafka and Flink client libraries and Schema Registry |
| stripe | development | Stripe development plugin for Claude |
| sumup | development | SumUp payment integrations across terminal and online checkout flows. |
| supabase | database | Supabase MCP integration for database operations, authentication, storage, and real-time subscriptions. |
| superdesign | design | Design or redesign frontend UI and marketing graphics on the Superdesign infinite canvas. |
| swift-lsp | development | Swift language server (SourceKit-LSP) for code intelligence |
| synthflow | automation | Connects Claude Code to the Synthflow AI voice-agent platform through its hosted MCP server, with skills for reviewing calls and auditing agent prompts,… |
| tavily | development | Build AI applications with real-time web data using Tavily's search, extract, crawl, and research APIs. |
| teamcity-cli | development | Agent skill for interacting with TeamCity CI/CD using the teamcity CLI. |
| telegram | productivity | Telegram messaging bridge with built-in access control. |
| terraform | development | The Terraform MCP Server provides seamless integration with Terraform ecosystem, enabling advanced automation and interaction capabilities for… |
| theme-examples | design | An example plugin to read, copy and change: thirty-eight animated backdrops behind the chat in the Claude desktop app, with frosted-glass panels, one per… |
| togetherai-skills | development | Agent Skills for Together AI platform — inference, training, embeddings, audio, video, images, function calling, and infrastructure. |
| twilio-developer-kit | development | Twilio Skills provide procedural knowledge for AI coding agents — which APIs to use, in what order, and what to avoid. |
| ui-theme-designer | design | Plugin for coding agents working with UI theme designer. |
| ui5 | development | SAPUI5 / OpenUI5 plugin for coding agents. |
| ui5-modernization | development | Complete UI5 modernization toolkit with workflow and specialized fix patterns for modernizing SAPUI5/OpenUI5 applications. |
| ui5-typescript-conversion | development | SAPUI5 / OpenUI5 plugin for coding agents. |
| unity | development | Unity's official plugin for Claude Code, with curated skills for game development, monetization, and performance optimization. |
| unreal-engine-skills-for-claude-code | development | Control Unreal Editor directly from Claude Code via MCP. |
| valtown | deployment | Build and deploy on Val Town. |
| vanguard-advisor-tools | productivity | Vanguard Advisor Tools for financial professionals: research and compare funds and ETFs across the industry and prepare for client conversations, using… |
| vanta | security | The Vanta plugin connects Claude Code to Vanta's security and compliance platform through the Vanta MCP server. |
| vanta-mcp-plugin | security | The Vanta plugin connects Claude Code to Vanta's security and compliance platform through the Vanta MCP server. |
| vercel | deployment | Vercel deployment platform integration. |
| vibe-prospecting | productivity | Vibe Prospecting connects Claude to live B2B company and contact data so users can search, match, enrich, filter, and export prospects at scale. |
| vsql-extension-builder | database | Builds a VillageSQL extension for MySQL end-to-end through a 7-phase persona-driven workflow. |
| windsor-ai | productivity | Connect Claude Code to 325+ business data sources via Windsor.ai. |
| wingspan | productivity | Ask Claude about the contractors you pay through Wingspan, what you owe them, and what is holding up a payment, then onboard contractors and log payments as… |
| wix | development | Build, manage, and deploy Wix sites and apps. |
| workos | security | WorkOS integration skills for AuthKit, SSO, Directory Sync, RBAC, Vault, Audit Logs, migrations, and API references. |
| xcode | development | Work with Xcode projects from Claude Code: build, run, and test schemes, render SwiftUI previews, drive simulators and devices, read build logs and… |
| youdotcom-agent-skills | productivity | You.com agent skills for web search, research with citations, and content extraction. |
| zapier | productivity | Connect 8,000+ apps to your AI workflow. |
| zilliz | database | Zilliz Cloud management plugin with 14 skills covering cluster lifecycle, collection schema, vector search, index tuning, bulk import, RBAC, backups, and… |
| zocks-advisor | productivity | Seven skills for financial advisors built on Zocks meeting intelligence: client behavioral profiles, attrition-risk ranking, held-away asset radar, client… |
| zoom-plugin | development | Claude plugin for planning, building, and debugging Zoom integrations across REST APIs, SDKs, webhooks, bots, and MCP workflows. |
| zoominfo | productivity | Search companies and contacts, enrich leads, find lookalikes, and get AI-ranked contact recommendations. |
| zscaler | security | Manage Zscaler cloud security platform including ZPA (private access), ZIA (internet access), ZDX (digital experience), ZCC (client connector), EASM (attack… |
| zyte-web-data | automation | Web scraping skills for Claude Code powered by the Zyte API — scrape sites, generate and run Scrapy spiders, define extraction schemas, and ship to Scrapy… |
