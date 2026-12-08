pipeline {
  agent { label 'devsecops' }
  tools {
    nodejs 'Node-20'
  }
  environment {
    SONAR_IP = '172.31.6.193'
    ECR_REGISTRY = '854689493890.dkr.ecr.us-east-1.amazonaws.com'
    IMAGE_REPO = "${ECR_REGISTRY}/depvion-devsecops"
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
        sh 'trivy fs --scanners vuln,secret --exit-code 0 --severity HIGH,CRITICAL --format json -o trivy-fs-report.json .'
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
  }
  post {
    always {
      archiveArtifacts artifacts: 'trivy-fs-report.json, sbom.cdx.json, trivy-image-report.json, docker-compose.yml, nginx/', allowEmptyArchive: true, fingerprint: true
    }
  }
}
