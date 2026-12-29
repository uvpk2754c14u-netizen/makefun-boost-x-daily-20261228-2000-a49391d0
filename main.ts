#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { argv } from 'process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const DEFAULT_OUTPUT_DIR = 'out';
const VALID_OUTPUT_CHARS = /^[a-zA-Z0-9._-]+$/;

// Parse arguments
function parseArgs(): { outputDir: string, help: boolean } {
  const args = { outputDir: DEFAULT_OUTPUT_DIR, help: false };
  
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg.startsWith('--output=')) {
      const value = arg.slice('--output='.length);
      if (!VALID_OUTPUT_CHARS.test(value)) {
        throw new Error(`Invalid output directory name: "${value}". Must contain only alphanumeric characters, dots, hyphens, and underscores.`);
      }
      args.outputDir = value;
    }
  }
  
  return args;
}

function printUsage(): void {
  console.log('Usage: node main.ts [OPTIONS]');
  console.log('');
  console.log('Options:');
  console.log('  --output=DIR       Output directory (default: out)');
  console.log('  --help, -h         Show this help message');
  console.log('');
  console.log('Environment Variables:');
  console.log(`  MAKEFUN_OUTPUT_DIR          --output=DIR equivalent (default: ${DEFAULT_OUTPUT_DIR})`);
  console.log('');
}

function validateEnv(): void {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR;
  if (outputDir && !VALID_OUTPUT_CHARS.test(outputDir)) {
    throw new Error(`Invalid MAKEFUN_OUTPUT_DIR: "${outputDir}". Must contain only alphanumeric characters, dots, hyphens, and underscores.`);
  }
}

function getOutputDir(): string {
  const envDir = process.env.MAKEFUN_OUTPUT_DIR;
  return envDir || DEFAULT_OUTPUT_DIR;
}

async function copyDirectory(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function generateDossier(outputDir: string): Promise<void> {
  const dossier = {
    project: 'boost-x-daily-20261228-2000',
    version: '1.0.0',
    type: 'playable-browser-game',
    meta: {
      description: 'A playable browser game in this MakeFun competition entry',
      platform: 'browser',
      runtime: 'node/node-22'
    },
    status: {
      playable: true,
      exported: true,
      source: {
        game: fs.existsSync(path.join(__dirname, 'game')),
        screenshots: fs.existsSync(path.join(__dirname, 'screenshots'))
      }
    }
  };
  
  await fs.writeFile(
    path.join(outputDir, 'dossier.json'),
    JSON.stringify(dossier, null, 2),
    'utf-8'
  );
}

async function validateRequiredDirs(): Promise<void> {
  const requiredDirs = ['game', 'screenshots'];
  const missing: string[] = [];

  for (const dir of requiredDirs) {
    if (!fs.existsSync(path.join(__dirname, dir))) {
      missing.push(dir);
    }
  }

  if (missing.length > 0) {
    throw new Error(`Missing required directories: ${missing.join(', ')}. All are required for a valid entry.`);
  }

  console.log('✓ All required directories found');
}

async function validateSourceDirs(): Promise<void> {
  const gameExists = fs.existsSync(path.join(__dirname, 'game'));
  const screenshotsExist = fs.existsSync(path.join(__dirname, 'screenshots'));

  if (!gameExists && !screenshotsExist) {
    console.warn('Warning: Neither "game" nor "screenshots" directories found.');
  } else if (!gameExists) {
    console.warn('Warning: "game" directory not found. Game content will be omitted from entry.');
  } else if (!screenshotsExist) {
    console.warn('Warning: "screenshots" directory not found. Screenshots will be omitted from entry.');
  }
}

async function main(): Promise<void> {
  try {
    validateEnv();

    const args = parseArgs();

    if (args.help) {
      printUsage();
      process.exit(0);
    }

    const outputDir = getOutputDir();

    await fs.mkdir(outputDir, { recursive: true });

    await validateRequiredDirs();
    await validateSourceDirs();
    
    const gameDest = path.join(outputDir, 'game');
    if (fs.existsSync(path.join(__dirname, 'game'))) {
      await copyDirectory(path.join(__dirname, 'game'), gameDest);
    }
    
    const screenshotsDest = path.join(outputDir, 'screenshots');
    if (fs.existsSync(path.join(__dirname, 'screenshots'))) {
      await copyDirectory(path.join(__dirname, 'screenshots'), screenshotsDest);
    }
    
    await generateDossier(outputDir);
    
    console.log(`✓ Entry created in "${outputDir}"`);
    if (fs.existsSync(gameDest)) {
      const gameFiles = await countFiles(gameDest);
      console.log(`✓ Copied game/ with ${gameFiles} file(s)`);
    }
    if (fs.existsSync(screenshotsDest)) {
      const screenshotFiles = await countFiles(screenshotsDest);
      console.log(`✓ Copied screenshots/ with ${screenshotFiles} file(s)`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invalid')) {
      console.error(error.message);
    } else {
      console.error('Error creating entry:', error);
    }
    process.exit(1);
  }
}

async function countFiles(dir: string): Promise<number> {
  return new Promise((resolve, reject) => {
    let count = 0;
    fs.readdir(dir, { withFileTypes: true }, (err, entries) => {
      if (err) return reject(err);
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const subCount = countFilesInDir(entry.path);
          count += subCount;
        } else {
          count++;
        }
      }
      resolve(count);
    });
  });
}

function countFilesInDir(dir: string): number {
  let count = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      count += countFilesInDir(path.join(dir, entry.name));
    } else {
      count++;
    }
  }
  return count;
}

main();
