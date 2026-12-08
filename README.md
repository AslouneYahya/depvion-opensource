# Depvion

**Dependency security scanner** — upload a manifest, get CVEs, fix versions, a 0–100 health score, and CycloneDX 1.5 SBOMs. No repository access required.

[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Application Preview

### Landing Page
Upload or paste any dependency manifest directly from the homepage — no account or Git repo permissions required.

![Depvion Landing Page](screenshots/depvion-home.png)

### Scan Dashboard
Breaks down vulnerable dependencies with CVE IDs, severity levels, fixed versions, and an overall 0–100 security health score.

![Depvion Dashboard](screenshots/dashboard.png)

---

## Architecture

```text
User ──► HTTPS (443) ──► Nginx (TLS 1.2/1.3 + Rate Limits) ──► Next.js 16 (standalone)
                                                                 │         │         │
                                                    ┌────────────┘         │         └────────────┐
                                                    ▼                      ▼                      ▼
                                              PostgreSQL 16             Redis 7             OSV.dev API
                                            (Users, Projects,       (Distributed Lock      (Live CVEs &
                                             Scans, API Keys)       & Hourly Scheduler)     Fix Versions)
```

### Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend & API** | Next.js 16, React 18, TypeScript, Tailwind CSS |
| **Database & Cache** | PostgreSQL 16 (JSONB snapshots), Redis 7 (`allkeys-lru` + AOF) |
| **Auth & Security** | JWT (HS256 via `jose`), `bcryptjs`, OAuth 2.0, SHA-256 `dp_live_` API keys, SSRF protection |
| **Containerization** | 3-stage non-root Alpine `Dockerfile`, Docker Compose (`nginx`, `certbot`, `web`, `postgres`, `redis`) |
| **DevSecOps CI/CD** | Jenkins (Controller + `devsecops` Agent), Trivy (SCA + Image + CycloneDX SBOM), SonarQube + PostgreSQL, AWS ECR |

---

## DevSecOps CI/CD Pipeline (`Jenkinsfile`)

Depvion uses an automated **Jenkins DevSecOps Pipeline** running on AWS EC2 (`c7i-flex.large`) with SonarQube SAST, Trivy SCA/Image scanning, CycloneDX SBOM generation, and AWS ECR publishing.

```mermaid
flowchart TD
    G["Git Push -> Jenkins (devsecops Agent)"] --> L["1. Lint & Typecheck
(npm ci && lint && typecheck)"]
    L --> SCA["2. Trivy FS Scan
(SCA + Secrets -> trivy-fs-report.json)"]
    SCA --> SQ["3. SonarQube Scan
(SonarScanner + Quality Gate wait=true)"]
    SQ --> ECR_IN["4. ECR Login
(EC2 IAM Role -> us-east-1)"]
    ECR_IN --> B["5. Build Image
(3-stage non-root Alpine standalone)"]
    B --> SBOM["6. Generate SBOM
(CycloneDX -> sbom.cdx.json)"]
    SBOM --> IMG["7. Trivy Image Scan
(trivy-image-report.json)"]
    IMG --> PUSH["8. Push to AWS ECR
(:BUILD_NUMBER & :latest)"]
    PUSH --> ART["Post: Archive All Reports, SBOM & Infra Configs"]
```

### Pipeline Result & Artifacts

![Depvion Pipeline Success](screenshots/devsecops/pipe-03-depvion-pipeline-result.png)

### Key Pipeline Design Choices
* **3-Stage Non-Root `Dockerfile`:** Separates `deps` (`npm ci`), `builder` (`output: "standalone"` with dummy build env vars so real secrets never enter image layers), and `runner` (unprivileged `nextjs` UID 1001 on `node:20-alpine`).
* **EBS Temp Storage (`TMPDIR=/var/tmp`):** Prevents Trivy database downloads from overflowing EC2's `/tmp` RAM-backed `tmpfs` (`disk quota exceeded`).
* **Nginx Dynamic Docker DNS:** Uses `resolver 127.0.0.11` and `set $nextjs http://web:3000` so Nginx never caches stale container IPs across redeployments, alongside `/api/auth/` (`5r/s`) and `/api/` (`30r/s`) rate limiting.
* **Archived Security Artifacts:** Every build archives `trivy-fs-report.json`, `sbom.cdx.json`, `trivy-image-report.json`, `docker-compose.yml`, and `nginx/`.

---

## Step-by-Step Infrastructure & Pipeline Walkthrough (Screenshots)

<details open>
<summary><strong>Pipeline Job & SonarQube Results (Depvion) (3 screenshots)</strong></summary>

#### Creating depvion-devsecops Pipeline job in Jenkins
![Creating depvion-devsecops Pipeline job in Jenkins](screenshots/devsecops/pipe-01-depvion-job-create.png)

#### Configuring local Depvion project in SonarQube
![Configuring local Depvion project in SonarQube](screenshots/devsecops/pipe-02-depvion-sonar-project.png)

#### Depvion Jenkins Pipeline Success & Archived Artifacts
![Depvion Jenkins Pipeline Success & Archived Artifacts](screenshots/devsecops/pipe-03-depvion-pipeline-result.png)

</details>

<details>
<summary><strong>Phase 1: AWS EC2 Instances, Security Groups & IAM Roles (13 screenshots)</strong></summary>

#### All 6 AWS EC2 instances (c7i-flex.large)
![All 6 AWS EC2 instances (c7i-flex.large)](screenshots/devsecops/aws-01-all-ec2-instances.png)

#### Jenkins Controller EC2 instance
![Jenkins Controller EC2 instance](screenshots/devsecops/aws-02-jenkins-controller-ec2.png)

#### Jenkins Controller Security Group
![Jenkins Controller Security Group](screenshots/devsecops/aws-03-jenkins-controller-sg.png)

#### Jenkins Build Agent (devsecops) EC2 instance
![Jenkins Build Agent (devsecops) EC2 instance](screenshots/devsecops/aws-04-jenkins-agent-ec2.png)

#### Jenkins Build Agent Security Group
![Jenkins Build Agent Security Group](screenshots/devsecops/aws-05-jenkins-agent-sg.png)

#### SonarQube Server EC2 instance
![SonarQube Server EC2 instance](screenshots/devsecops/aws-06-sonarqube-ec2.png)

#### SonarQube Security Group (Port 9000)
![SonarQube Security Group (Port 9000)](screenshots/devsecops/aws-07-sonarqube-sg.png)

#### OWASP ZAP DAST Agent Security Group
![OWASP ZAP DAST Agent Security Group](screenshots/devsecops/aws-08-dast-zap-sg.png)

#### IAM Role for Jenkins Agent (Step 1)
![IAM Role for Jenkins Agent (Step 1)](screenshots/devsecops/aws-09-iam-role-agent-1.png)

#### IAM Role for Jenkins Agent (Step 2)
![IAM Role for Jenkins Agent (Step 2)](screenshots/devsecops/aws-10-iam-role-agent-2.png)

#### IAM Role for Jenkins Agent (Step 3)
![IAM Role for Jenkins Agent (Step 3)](screenshots/devsecops/aws-11-iam-role-agent-3.png)

#### IAM Role for Jenkins Agent (Step 4)
![IAM Role for Jenkins Agent (Step 4)](screenshots/devsecops/aws-12-iam-role-agent-4.png)

#### Depvion Staging Security Group
![Depvion Staging Security Group](screenshots/devsecops/aws-13-depvion-stg-sg.png)

</details>

<details>
<summary><strong>Phase 2: SSH Access & Host Hardening (6 screenshots)</strong></summary>

#### Moving SSH private key with chmod 400 permissions
![Moving SSH private key with chmod 400 permissions](screenshots/devsecops/ssh-01-move-private-key.png)

#### SSH into Jenkins Controller EC2
![SSH into Jenkins Controller EC2](screenshots/devsecops/ssh-02-to-controller.png)

#### SSH into Jenkins Agent EC2
![SSH into Jenkins Agent EC2](screenshots/devsecops/ssh-03-to-agent.png)

#### SSH into SonarQube EC2
![SSH into SonarQube EC2](screenshots/devsecops/ssh-04-to-sonarqube.png)

#### SSH into OWASP ZAP EC2
![SSH into OWASP ZAP EC2](screenshots/devsecops/ssh-05-to-dast-zap.png)

#### SSH into Depvion Staging EC2
![SSH into Depvion Staging EC2](screenshots/devsecops/ssh-06-to-depvion.png)

</details>

<details>
<summary><strong>Phase 3: Jenkins Controller & Agent Setup (22 screenshots)</strong></summary>

#### Installing Java JDK on Jenkins Controller
![Installing Java JDK on Jenkins Controller](screenshots/devsecops/jenkins-01-install-java-jdk.png)

#### Adding official Jenkins apt repository
![Adding official Jenkins apt repository](screenshots/devsecops/jenkins-02-repo-link.png)

#### Installing Jenkins on Controller EC2
![Installing Jenkins on Controller EC2](screenshots/devsecops/jenkins-03-install-jenkins.png)

#### Setting system timezone on Jenkins Controller
![Setting system timezone on Jenkins Controller](screenshots/devsecops/jenkins-04-set-timezone.png)

#### Starting and verifying Jenkins systemd service
![Starting and verifying Jenkins systemd service](screenshots/devsecops/jenkins-05-start-daemon.png)

#### Locating Jenkins initialAdminPassword
![Locating Jenkins initialAdminPassword](screenshots/devsecops/jenkins-06-initial-admin-pwd.png)

#### Unlocking Jenkins Controller UI
![Unlocking Jenkins Controller UI](screenshots/devsecops/jenkins-07-unlock-controller.png)

#### Installing suggested Jenkins plugins
![Installing suggested Jenkins plugins](screenshots/devsecops/jenkins-08-install-plugins.png)

#### Creating Jenkins admin user
![Creating Jenkins admin user](screenshots/devsecops/jenkins-09-create-admin-user.png)

#### Configuring Jenkins Instance URL
![Configuring Jenkins Instance URL](screenshots/devsecops/jenkins-10-configure-url.png)

#### Installing JDK on Jenkins Agent EC2
![Installing JDK on Jenkins Agent EC2](screenshots/devsecops/jenkins-11-agent-install-jdk.png)

#### Creating dedicated jenkins user on Agent EC2
![Creating dedicated jenkins user on Agent EC2](screenshots/devsecops/jenkins-12-agent-create-user.png)

#### Generating Ed25519 SSH key pair on Controller
![Generating Ed25519 SSH key pair on Controller](screenshots/devsecops/jenkins-13-controller-ssh-keygen.png)

#### Adding Controller public key to Agent authorized_keys
![Adding Controller public key to Agent authorized_keys](screenshots/devsecops/jenkins-14-agent-authorized-keys.png)

#### Testing SSH connection from Controller to Agent
![Testing SSH connection from Controller to Agent](screenshots/devsecops/jenkins-15-test-ssh-to-agent.png)

#### Creating permanent agent node in Jenkins UI
![Creating permanent agent node in Jenkins UI](screenshots/devsecops/jenkins-16-ui-add-agent.png)

#### Configuring remote root directory and devsecops label
![Configuring remote root directory and devsecops label](screenshots/devsecops/jenkins-17-ui-agent-label-dir.png)

#### Selecting SSH Username with private key credential
![Selecting SSH Username with private key credential](screenshots/devsecops/jenkins-18-ui-agent-key-1.png)

#### Configuring SSH private key credential
![Configuring SSH private key credential](screenshots/devsecops/jenkins-19-ui-agent-key-2.png)

#### Linking Agent private IP with SSH key
![Linking Agent private IP with SSH key](screenshots/devsecops/jenkins-20-ui-link-private-ip.png)

#### Fetching and appending Agent SSH host key to known_hosts
![Fetching and appending Agent SSH host key to known_hosts](screenshots/devsecops/jenkins-21-fetch-host-key.png)

#### Jenkins Agent connected and online
![Jenkins Agent connected and online](screenshots/devsecops/jenkins-22-agent-connected.png)

</details>

<details>
<summary><strong>Phase 4: SonarQube + PostgreSQL Server Setup (17 screenshots)</strong></summary>

#### Installing Java JRE/JDK on SonarQube EC2
![Installing Java JRE/JDK on SonarQube EC2](screenshots/devsecops/sonar-01-install-jre.png)

#### Installing PostgreSQL on SonarQube EC2
![Installing PostgreSQL on SonarQube EC2](screenshots/devsecops/sonar-02-install-postgresql.png)

#### Creating SonarQube PostgreSQL user and database
![Creating SonarQube PostgreSQL user and database](screenshots/devsecops/sonar-03-setup-postgresql.png)

#### Verifying PostgreSQL service status
![Verifying PostgreSQL service status](screenshots/devsecops/sonar-04-verify-postgresql.png)

#### Configuring vm.max_map_count and fs.file-max
![Configuring vm.max_map_count and fs.file-max](screenshots/devsecops/sonar-05-kernel-sysctl.png)

#### Configuring ulimits for SonarQube
![Configuring ulimits for SonarQube](screenshots/devsecops/sonar-06-ulimits.png)

#### Creating dedicated sonar system user
![Creating dedicated sonar system user](screenshots/devsecops/sonar-07-dedicated-user.png)

#### Installing SonarQube Community edition in /opt
![Installing SonarQube Community edition in /opt](screenshots/devsecops/sonar-08-install-sonarqube.png)

#### Inspecting sonar.properties configuration
![Inspecting sonar.properties configuration](screenshots/devsecops/sonar-09-config-properties.png)

#### Configuring SonarQube PostgreSQL JDBC URL
![Configuring SonarQube PostgreSQL JDBC URL](screenshots/devsecops/sonar-10-config-postgres-jdbc.png)

#### Creating SonarQube systemd service unit
![Creating SonarQube systemd service unit](screenshots/devsecops/sonar-11-systemd-service.png)

#### Logging into SonarQube UI
![Logging into SonarQube UI](screenshots/devsecops/sonar-12-login.png)

#### Creating dedicated jenkins-sonar CI user
![Creating dedicated jenkins-sonar CI user](screenshots/devsecops/sonar-13-create-ci-user.png)

#### Granting Execute Analysis permissions to CI user
![Granting Execute Analysis permissions to CI user](screenshots/devsecops/sonar-14-grant-permissions.png)

#### Generating SonarQube token for Jenkins
![Generating SonarQube token for Jenkins](screenshots/devsecops/sonar-15-generate-token.png)

#### SonarQube create local project screen
![SonarQube create local project screen](screenshots/devsecops/sonar-16-project-create-page.png)

#### Selecting Clean as You Code baseline configuration
![Selecting Clean as You Code baseline configuration](screenshots/devsecops/sonar-17-default-quality-config.png)

</details>

<details>
<summary><strong>Phase 5: DevSecOps Tools (Trivy, Docker, AWS CLI, NodeJS, SonarScanner) & Credentials (14 screenshots)</strong></summary>

#### Installing Trivy repository key on Agent (Part 1)
![Installing Trivy repository key on Agent (Part 1)](screenshots/devsecops/tools-01-install-trivy-1.png)

#### Installing Trivy binary on Agent (Part 2)
![Installing Trivy binary on Agent (Part 2)](screenshots/devsecops/tools-02-install-trivy-2.png)

#### Installing AWS CLI v2 on Jenkins Agent
![Installing AWS CLI v2 on Jenkins Agent](screenshots/devsecops/tools-03-install-aws-cli.png)

#### Verifying AWS CLI version on Jenkins Agent
![Verifying AWS CLI version on Jenkins Agent](screenshots/devsecops/tools-04-verify-aws-cli.png)

#### Installing Docker Engine on Jenkins Agent
![Installing Docker Engine on Jenkins Agent](screenshots/devsecops/tools-05-install-docker.png)

#### Adding jenkins/ubuntu user to docker group
![Adding jenkins/ubuntu user to docker group](screenshots/devsecops/tools-06-add-docker-group.png)

#### Configuring Maven-3.9 in Jenkins Tools
![Configuring Maven-3.9 in Jenkins Tools](screenshots/devsecops/tools-07-jenkins-maven-tool.png)

#### Configuring Node-20 in Jenkins Tools
![Configuring Node-20 in Jenkins Tools](screenshots/devsecops/tools-08-jenkins-nodejs-tool.png)

#### Configuring SonarScanner plugin in Jenkins Tools
![Configuring SonarScanner plugin in Jenkins Tools](screenshots/devsecops/tools-09-jenkins-sonar-plugin.png)

#### Adding GitHub credential type in Jenkins
![Adding GitHub credential type in Jenkins](screenshots/devsecops/tools-10-cred-github-1.png)

#### Configuring GitHub username/token credential
![Configuring GitHub username/token credential](screenshots/devsecops/tools-11-cred-github-2.png)

#### Selecting Secret text for SonarQube credential
![Selecting Secret text for SonarQube credential](screenshots/devsecops/tools-12-cred-sonar-1.png)

#### Configuring sonarqube-token Secret text in Jenkins
![Configuring sonarqube-token Secret text in Jenkins](screenshots/devsecops/tools-13-cred-sonar-2.png)

#### Generating withCredentials Groovy snippet in Jenkins
![Generating withCredentials Groovy snippet in Jenkins](screenshots/devsecops/tools-14-sonar-snippet-gen.png)

</details>


---

## Quick Start

### Local Development
```bash
npm install
cp .env.example .env   # Configure POSTGRES_PASSWORD & DEPVION_JWT_SECRET
docker compose up -d postgres redis
npm run dev
```

### Production / Docker Compose
```bash
# On first domain boot (for real Let's Encrypt TLS):
chmod +x init-ssl.sh && ./init-ssl.sh your-domain.com your@email.com

# Start full stack (Nginx + Certbot + Web + Postgres + Redis):
docker compose up -d
```

---

## Supported Ecosystems

npm, Yarn, pnpm, Bun, Maven, Gradle, sbt, pip, Pipenv, Poetry, Conda, Composer, Cargo, Go, RubyGems, NuGet, Swift, CocoaPods, Pub, Hex, Conan, CRAN, Haskell (cabal/stack), GitHub Actions — **25 parsers** across **16 ecosystems**.

## License

MIT
