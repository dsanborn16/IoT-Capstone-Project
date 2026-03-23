# IoT Capstone Project - GitHub Push Script (PowerShell)
# Run this script to push the repository to GitHub
# Usage: .\push-to-github.ps1 -RepoUrl "https://github.com/username/IoT-Capstone-Project.git"

param(
    [Parameter(Mandatory=$true)]
    [string]$RepoUrl,
    
    [string]$Branch = "main"
)

$ErrorActionPreference = "Stop"

# Color helper function
function Write-ColorOutput {
    param($Color, $Text)
    Write-Host $Text -ForegroundColor $Color
}

Write-Host "========================================" -ForegroundColor Yellow
Write-Host "IoT Capstone Project - GitHub Push" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow
Write-Host ""

try {
    # Step 1: Check Git repository
    Write-ColorOutput Green "[1/4] Checking Git repository..."
    if (-not (Test-Path ".git" -PathType Container)) {
        Write-ColorOutput Red "✗ Not in a Git repository"
        exit 1
    }
    Write-ColorOutput Green "✓ Git repository found"

    # Step 2: Check for uncommitted changes
    Write-Host ""
    Write-ColorOutput Green "[2/4] Checking for uncommitted changes..."
    $status = git status --porcelain
    if ($status) {
        Write-ColorOutput Red "✗ Uncommitted changes found:"
        Write-Host $status
        Write-Host ""
        Write-ColorOutput Yellow "Commit changes first with: git add -A && git commit -m 'message'"
        exit 1
    }
    Write-ColorOutput Green "✓ Working tree clean"

    # Step 3: Set up remote repository
    Write-Host ""
    Write-ColorOutput Green "[3/4] Setting up remote repository..."
    
    # Remove existing origin if it exists
    $gitRemotes = git remote 2>$null
    if ($gitRemotes -like "*origin*") {
        git remote remove origin 2>$null | Out-Null
    }

    # Add new origin
    git remote add origin $RepoUrl
    Write-ColorOutput Green "✓ Remote 'origin' added"

    # Step 4: Push to GitHub
    Write-Host ""
    Write-ColorOutput Green "[4/4] Pushing to GitHub..."

    # Get current branch
    $currentBranch = git rev-parse --abbrev-ref HEAD
    if ($currentBranch -ne $Branch) {
        Write-ColorOutput Yellow "Renaming branch from $currentBranch to $Branch..."
        git branch -M $Branch
    }

    # Push to remote
    git push -u origin $Branch
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-ColorOutput Green "✓ PUSH SUCCESSFUL!"
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Repository URL: $RepoUrl"
    Write-Host "Branch: $Branch"
    Write-Host ""
    Write-Host "Next steps:"
    Write-Host "1. Go to: $RepoUrl"
    Write-Host "2. Verify all files are visible"
    Write-Host "3. Check repository is PUBLIC in Settings"
    Write-Host "4. Share URL for project submission"
    Write-Host ""

} catch {
    Write-Host ""
    Write-ColorOutput Red "✗ Error occurred:"
    Write-Host $_.Exception.Message
    Write-Host ""
    Write-Host "Troubleshooting:"
    Write-Host "- Check GitHub personal access token"
    Write-Host "- Verify SSH keys are configured (if using SSH)"
    Write-Host "- Ensure repository exists and is empty on GitHub"
    exit 1
}
