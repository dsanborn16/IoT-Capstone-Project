#!/bin/bash
# IoT Capstone Project - GitHub Push Script
# Run this script to push the repository to GitHub

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
REPO_URL="${1:-}"
BRANCH="main"

echo -e "${YELLOW}========================================${NC}"
echo -e "${YELLOW}IoT Capstone Project - GitHub Push${NC}"
echo -e "${YELLOW}========================================${NC}"
echo ""

# Check if repository URL was provided
if [ -z "$REPO_URL" ]; then
    echo -e "${RED}Error: Repository URL not provided${NC}"
    echo ""
    echo "Usage: bash push-to-github.sh <GITHUB_REPO_URL>"
    echo ""
    echo "Examples:"
    echo "  bash push-to-github.sh https://github.com/username/IoT-Capstone-Project.git"
    echo "  bash push-to-github.sh git@github.com:username/IoT-Capstone-Project.git"
    echo ""
    exit 1
fi

cd "$(dirname "$0")"

echo -e "${GREEN}[1/4]${NC} Checking Git repository..."
if [ ! -d ".git" ]; then
    echo -e "${RED}✗ Not in a Git repository${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Git repository found${NC}"

echo ""
echo -e "${GREEN}[2/4]${NC} Checking for uncommitted changes..."
if [ -n "$(git status --porcelain)" ]; then
    echo -e "${RED}✗ Uncommitted changes found:${NC}"
    git status --short
    echo ""
    echo "Commit changes first with: git add -A && git commit -m 'message'"
    exit 1
fi
echo -e "${GREEN}✓ Working tree clean${NC}"

echo ""
echo -e "${GREEN}[3/4]${NC} Setting up remote repository..."
# Remove existing origin if it exists
git remote rm origin 2>/dev/null || true

# Add new origin
if git remote add origin "$REPO_URL"; then
    echo -e "${GREEN}✓ Remote 'origin' added${NC}"
else
    echo -e "${RED}✗ Failed to add remote${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}[4/4]${NC} Pushing to GitHub..."

# Rename master to main if needed
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$CURRENT_BRANCH" != "$BRANCH" ]; then
    echo -e "${YELLOW}Renaming branch from ${CURRENT_BRANCH} to ${BRANCH}...${NC}"
    git branch -M "$BRANCH"
fi

# Push to remote
if git push -u origin "$BRANCH"; then
    echo -e "${GREEN}✓ Successfully pushed to GitHub${NC}"
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ PUSH SUCCESSFUL!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo "Repository URL: $REPO_URL"
    echo "Branch: $BRANCH"
    echo ""
    echo "Next steps:"
    echo "1. Go to: $REPO_URL"
    echo "2. Verify all files are visible"
    echo "3. Check repository is PUBLIC in Settings"
    echo "4. Share URL for project submission"
    echo ""
else
    echo -e "${RED}✗ Failed to push to GitHub${NC}"
    echo ""
    echo "Troubleshooting:"
    echo "- Check GitHub personal access token"
    echo "- Verify SSH keys are configured (if using SSH)"
    echo "- Ensure repository is empty (no README from GitHub)"
    exit 1
fi
