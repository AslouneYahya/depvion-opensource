pipeline {
  agent { label 'devsecops' }
  tools {
    nodejs 'Node-20'
  }
  environment {
    SONAR_IP = '172.31.6.193'
    ECR_REGISTRY = '854689493890.dkr.ecr.us-east-1.amazonaws.com'
    IMAGE_REPO = "${ECR_REGISTRY}/depvion-devsecops"
    STG_IP = '172.31.11.235'
    TMPDIR = '/var/tmp'
  }
  stages {
    stage('Lint & Typecheck') {
      steps {
        sh '''
          npm ci --no-audit --no-fund
          npm run lint
          npm run typecheck
        '''
      }
    }
    stage('Trivy FS Scan') {
      steps {
        sh 'trivy fs --skip-dirs public/samples --scanners vuln,secret --exit-code 0 --severity HIGH,CRITICAL --format json -o trivy-fs-report.json .'
      }
    }
    stage('SonarQube Scan') {
      steps {
        withCredentials([string(credentialsId: 'sonar-token', variable: 'SONAR_TOKEN')]) {
          withEnv(["SCANNER_HOME=${tool 'SonarScanner'}"]) {
            sh '''
              "$SCANNER_HOME/bin/sonar-scanner" \
                -Dsonar.projectKey=depvion-devsecops \
                -Dsonar.sources=src \
                -Dsonar.host.url="http://${SONAR_IP}:9000" \
                -Dsonar.token="${SONAR_TOKEN}" \
                -Dsonar.qualitygate.wait=true
            '''
          }
        }
      }
    }
    stage('ECR Login') {
      steps {
        sh 'aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin $ECR_REGISTRY'
      }
    }
    stage('Build Image') {
      steps {
        sh 'export DOCKER_BUILDKIT=0 && docker build --platform linux/amd64 -t "$IMAGE_REPO:$BUILD_NUMBER" -t "$IMAGE_REPO:latest" .'
      }
    }
    stage('Generate SBOM') {
      steps {
        sh 'trivy image --format cyclonedx --output sbom.cdx.json "$IMAGE_REPO:$BUILD_NUMBER"'
      }
    }
    stage('Trivy Image Scan') {
      steps {
        sh 'trivy image --exit-code 0 --severity HIGH,CRITICAL --format json -o trivy-image-report.json "$IMAGE_REPO:$BUILD_NUMBER"'
      }
    }
    stage('Push to ECR') {
      steps {
        sh 'docker push "$IMAGE_REPO:$BUILD_NUMBER"'
        sh 'docker push "$IMAGE_REPO:latest"'
      }
    }
    stage('Deploy to Staging') {
      steps {
        sshagent(['stg-ssh-key']) {
          sh '''
            ssh -o StrictHostKeyChecking=no ubuntu@${STG_IP} "mkdir -p ~/app"
            scp -o StrictHostKeyChecking=no -r docker-compose.yml nginx ubuntu@${STG_IP}:~/app/
            ssh -o StrictHostKeyChecking=no ubuntu@${STG_IP} "
              set -e
              cd ~/app
              aws secretsmanager get-secret-value --region us-east-1 --secret-id depvion/staging --query SecretString --output text > .env
              chmod 600 .env
              if [ ! -f certbot/conf/live/depvion.com/fullchain.pem ]; then
                mkdir -p certbot/conf/live/depvion.com certbot/www
                openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
                  -keyout certbot/conf/live/depvion.com/privkey.pem \
                  -out certbot/conf/live/depvion.com/fullchain.pem \
                  -subj '/CN=staging.depvion.local'
              fi
              aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin ${ECR_REGISTRY}
              IMAGE_REPO=${IMAGE_REPO} DEPVION_IMAGE_TAG=${BUILD_NUMBER} docker compose pull web
              IMAGE_REPO=${IMAGE_REPO} DEPVION_IMAGE_TAG=${BUILD_NUMBER} docker compose up -d
              docker image prune -f
            "
          '''
        }
      }
    }
    stage('Verify Staging') {
      steps {
        sh '''
          curl -fk --retry 12 --retry-delay 5 https://${STG_IP}/api/health
          curl -fk -X POST https://${STG_IP}/api/scan \
            -H "Content-Type: application/json" \
            -d '{"filename":"package.json","content":"{\\"dependencies\\":{\\"lodash\\":\\"4.17.20\\"}}"}' \
            | grep -q "lodash"
        '''
      }
    }
  }
  post {
    always {
      archiveArtifacts artifacts: 'trivy-fs-report.json, sbom.cdx.json, trivy-image-report.json, docker-compose.yml, nginx/', allowEmptyArchive: true, fingerprint: true
    }
  }
}
