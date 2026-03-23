# GitHub Push Instructions for Project Submission

## Quick Setup (Run These Commands)

```powershell
cd "s:\Senior Project"

# Option 1: If you have a GitHub Personal Access Token
$token = "your_github_token_here"
$username = "your_github_username"
$repo = "IoT-Capstone-Project"

# Create the repository URL
$repoUrl = "https://${username}:${token}@github.com/${username}/${repo}.git"

# Add remote and push
git remote add origin $repoUrl
git branch -M main
git push -u origin main
```

## Step-by-Step Manual Process

### Step 1: Create GitHub Repository
1. Go to https://github.com/new
2. Repository name: `IoT-Capstone-Project`
3. Description: "Complete IoT Ecosystem - MQTT Broker, ESP32 Nodes, Web Dashboard - Senior Capstone Project"
4. **Select "Public"** ✓ (Required for project submission)
5. Do NOT initialize with README (we already have one)
6. Click "Create repository"

### Step 2: Configure Git Remote

```bash
cd "s:\Senior Project"

# Set repository URL (replace YOUR_USERNAME)
git remote add origin https://github.com/YOUR_USERNAME/IoT-Capstone-Project.git

# Rename branch to main
git branch -M main

# Push to GitHub
git push -u origin main
```

### Step 3: Verify Public Access

1. Visit: https://github.com/YOUR_USERNAME/IoT-Capstone-Project
2. Verify repository shows as **Public**
3. Click "Code" - should show HTTPS URL accessible to everyone
4. README.md should display correctly

## What Gets Published

**24 Files Total (3,500+ lines of code and documentation):**

- **MQTT Broker:** docker-compose.yml, mosquitto.conf, acl.conf, passwd.txt
- **ESP32 Firmware:** ESP32_IoT_Node.cpp (392 lines), platformio.ini, config.h
- **Web Dashboard:** server.js (286 lines), index.html, app.js (404 lines), style.css (293 lines)
- **Documentation:** ARCHITECTURE.md, DEPLOYMENT.md, MQTT_TOPICS.md, QUICK_START.md, README.md
- **Deployment:** DEPLOY_TO_SERVER.sh, DEPLOY_WINDOWS.ps1, Deployment guides
- **Source Control:** .git/ directory with commit history

## Repository Structure on GitHub

```
IoT-Capstone-Project/
├── mqtt-broker/
│   ├── docker-compose.yml
│   └── config/
│       ├── mosquitto.conf
│       ├── acl.conf
│       └── passwd.txt
├── esp32-firmware/
│   ├── platformio.ini
│   ├── src/ESP32_IoT_Node.cpp
│   └── include/config.h
├── web-dashboard/
│   ├── server.js
│   ├── package.json
│   └── public/
│       ├── index.html
│       ├── js/app.js
│       └── css/style.css
├── documentation/
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   └── MQTT_TOPICS.md
├── README.md
├── QUICK_START.md
├── DEPLOYMENT_SUMMARY.md
├── DEPLOYMENT_INSTRUCTIONS.md
├── MASTER_DEPLOYMENT_GUIDE.md
├── SERVER_DEPLOYMENT_CHECKLIST.md
├── .gitignore
└── FILE_MANIFEST.md
```

## Using GitHub CLI (Alternative Method)

If you have `gh` CLI installed:

```powershell
cd "s:\Senior Project"

# Create repository on GitHub
gh repo create IoT-Capstone-Project --public --source=. --remote=origin --push
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "fatal: remote origin already exists" | `git remote remove origin` then re-add |
| Authentication failed | Use Personal Access Token instead of password |
| "Permission denied" | Check SSH keys or use HTTPS with token |
| "Repository not public" | Go to GitHub Settings → Visibility → Change to Public |

## After Pushing to GitHub

Your project will be:
- ✓ Publicly accessible 
- ✓ Viewable by instructors and peers
- ✓ Ready for submission
- ✓ Cloneable by anyone: `git clone https://github.com/YOUR_USERNAME/IoT-Capstone-Project.git`

## Verify Deployment

After pushing, verify on 192.168.20.88:

```bash
ssh root@192.168.20.88 "cd /opt/iot-capstone && git log --oneline"
```

---

**Your project is now ready for public submission!**

All files are committed locally and ready to push to GitHub as a public repository.
