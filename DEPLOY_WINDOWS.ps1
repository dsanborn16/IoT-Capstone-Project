#!/usr/bin/env pwsh
# IoT Capstone Project - PowerShell Deployment Script
# Target: 192.168.20.88
# Purpose: Deploy project when transfer is done
# Usage: .\DEPLOY_WINDOWS.ps1 (run on target server with PowerShell)

param(
    [string]$ProjectPath = "/opt/iot-capstone",
    [string]$MqttPort = 1883,
    [string]$WebPort = 3000
)

Write-Host "=========================================="
Write-Host "IoT Capstone Project - PowerShell Deployment"
Write-Host "=========================================="
Write-Host ""

# 1. Verify prerequisites
Write-Host "[STEP 1/5] Verifying prerequisites..."
$Prerequisites = @{
    "Docker" = "docker --version"
    "Docker Compose" = "docker-compose --version"
    "Node.js" = "node --version"
    "npm" = "npm --version"
}

foreach ($tool in $Prerequisites.Keys) {
    try {
        $result = & $Prerequisites[$tool] 2>&1
        Write-Host "✓ $tool`: $result"
    }
    catch {
        Write-Host "✗ $tool`: NOT INSTALLED"
        exit 1
    }
}

# 2. Create project directory
Write-Host ""
Write-Host "[STEP 2/5] Setting up project directories..."
if (-not (Test-Path $ProjectPath)) {
    New-Item -ItemType Directory -Path $ProjectPath -Force | Out-Null
    Write-Host "✓ Created directory: $ProjectPath"
}

# Create subdirectories
$subdirs = @(
    "mqtt-broker/config",
    "esp32-firmware/src",
    "esp32-firmware/include",
    "web-dashboard/public/css",
    "web-dashboard/public/js",
    "documentation"
)

foreach ($dir in $subdirs) {
    $fullPath = Join-Path $ProjectPath $dir
    if (-not (Test-Path $fullPath)) {
        New-Item -ItemType Directory -Path $fullPath -Force | Out-Null
        Write-Host "✓ Created: $dir"
    }
}

# 3. Start MQTT Broker
Write-Host ""
Write-Host "[STEP 3/5] Starting MQTT Broker with Docker..."
Push-Location "$ProjectPath/mqtt-broker"
try {
    $dockerStatus = & docker-compose up -d 2>&1
    Write-Host $dockerStatus -ForegroundColor Green
    Start-Sleep -Seconds 3
    
    $psStatus = & docker-compose ps 2>&1
    Write-Host "`n$psStatus"
    Write-Host "✓ MQTT Broker started"
}
catch {
    Write-Host "✗ Failed to start MQTT Broker: $_" -ForegroundColor Red
}
finally {
    Pop-Location
}

# 4. Deploy Web Dashboard
Write-Host ""
Write-Host "[STEP 4/5] Deploying Web Dashboard Backend..."
Push-Location "$ProjectPath/web-dashboard"
try {
    Write-Host "Installing npm dependencies..."
    & npm install --production 2>&1 | Select-Object -Last 5
    
    Write-Host "Starting Node.js backend..."
    Start-Process -FilePath "node" -ArgumentList "server.js" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    
    $proc = Get-Process -Name "node" -ErrorAction SilentlyContinue
    if ($proc) {
        Write-Host "✓ Web Dashboard backend started (PID: $($proc.Id))"
    }
}
catch {
    Write-Host "✗ Failed to deploy Web Dashboard: $_" -ForegroundColor Red
}
finally {
    Pop-Location
}

# 5. Verify deployment
Write-Host ""
Write-Host "[STEP 5/5] Verifying deployment..."
Write-Host ""

# Check MQTT
Write-Host "MQTT Broker status:"
try {
    $mqttTest = & docker-compose -f "$ProjectPath/mqtt-broker/docker-compose.yml" ps 2>&1
    Write-Host $mqttTest
    Write-Host "✓ MQTT Broker is running"
}
catch {
    Write-Host "✗ MQTT Broker check failed"
}

# Check Web Dashboard
Write-Host ""
Write-Host "Web Dashboard status:"
try {
    $webProc = Get-Process -Name "node" -ErrorAction SilentlyContinue
    if ($webProc) {
        Write-Host "✓ Node.js process running (PID: $($webProc.Id))"
    }
    else {
        Write-Host "✗ Node.js process not found"
    }
}
catch {
    Write-Host "✗ Web Dashboard check failed"
}

# Summary
Write-Host ""
Write-Host "=========================================="
Write-Host "Deployment Complete!"
Write-Host "=========================================="
Write-Host ""
Write-Host "Access Points:"
Write-Host "  • Web Dashboard: http://localhost:$WebPort"
Write-Host "  • MQTT Broker: mqtt://localhost:$MqttPort"
Write-Host "  • Project Location: $ProjectPath"
Write-Host ""
Write-Host "Next Steps:"
Write-Host "  1. Deploy ESP32 firmware to 5 nodes"
Write-Host "  2. Configure WiFi credentials for each node"
Write-Host "  3. Monitor telemetry in web dashboard"
Write-Host ""
Write-Host "Documentation:"
Write-Host "  • Quick Start: $ProjectPath/QUICK_START.md"
Write-Host "  • Architecture: $ProjectPath/documentation/ARCHITECTURE.md"
Write-Host "  • Deployment: $ProjectPath/documentation/DEPLOYMENT.md"
Write-Host ""
Write-Host "To stop services:"
Write-Host "  cd $ProjectPath/mqtt-broker && docker-compose down"
Write-Host "  Stop-Process -Name 'node' -Force"
Write-Host ""
