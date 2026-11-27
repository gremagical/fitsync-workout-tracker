import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const argFlavor = (process.argv[2] || 'client').toLowerCase();
const isCoach = argFlavor === 'pt' || argFlavor === 'coach';
const doAndroidSync = process.argv.includes('--android-sync');

const flavor = isCoach
  ? {
      role: 'coach',
      appId: 'com.fitsync.pt',
      appName: 'FitSync PT',
      webDir: 'dist-pt'
    }
  : {
      role: 'client',
      appId: 'com.fitsync.client',
      appName: 'FitSync Client',
      webDir: 'dist-client'
    };

const rootDir = process.cwd();
console.log(`\n=== Building ${flavor.appName} (${flavor.role}) -> ${flavor.webDir} ===\n`);

execSync('npx vite build', {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_APP_ROLE: flavor.role,
    VITE_OUT_DIR: flavor.webDir
  }
});

if (doAndroidSync) {
  console.log(`\n=== Configuring Capacitor Android for ${flavor.appName} (${flavor.appId}) ===\n`);

  // 1. Update capacitor.config.json
  const capConfigPath = path.join(rootDir, 'capacitor.config.json');
  const capConfig = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
  capConfig.appId = flavor.appId;
  capConfig.appName = flavor.appName;
  capConfig.webDir = flavor.webDir;
  fs.writeFileSync(capConfigPath, JSON.stringify(capConfig, null, 2) + '\n', 'utf8');

  // 2. Update android/app/build.gradle applicationId
  const gradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let gradle = fs.readFileSync(gradlePath, 'utf8');
    gradle = gradle.replace(/applicationId\s+"[^"]+"/, `applicationId "${flavor.appId}"`);
    fs.writeFileSync(gradlePath, gradle, 'utf8');
  }

  // 3. Update android/app/src/main/res/values/strings.xml app_name
  const stringsPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  if (fs.existsSync(stringsPath)) {
    let stringsXml = fs.readFileSync(stringsPath, 'utf8');
    stringsXml = stringsXml
      .replace(/<string name="app_name">[^<]*<\/string>/, `<string name="app_name">${flavor.appName}</string>`)
      .replace(/<string name="title_activity_main">[^<]*<\/string>/, `<string name="title_activity_main">${flavor.appName}</string>`);
    fs.writeFileSync(stringsPath, stringsXml, 'utf8');
  }

  execSync('npx cap sync android', { stdio: 'inherit' });
}

console.log(`\nDone: ${flavor.appName} ready in ${flavor.webDir}\n`);
