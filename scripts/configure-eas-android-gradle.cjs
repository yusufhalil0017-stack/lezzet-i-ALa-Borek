// Use the checked-in official Foojay artifacts when the Gradle plugin portal
// is unavailable on an Expo worker. This only affects the current build worker.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

if (process.env.EAS_BUILD_PLATFORM === 'android') {
  const repository = path.resolve(__dirname, '..', 'build-support', 'foojay-maven');
  if (!fs.existsSync(repository)) throw Error('Missing local Foojay repository');
  const initDir = path.join(process.env.GRADLE_USER_HOME || path.join(os.homedir(), '.gradle'), 'init.d');
  fs.mkdirSync(initDir, { recursive: true });
  const url = pathToFileURL(repository).href;
  fs.writeFileSync(path.join(initDir, 'restaurant-foojay.gradle'), `
def redirectCentral = { repository ->
  if (repository instanceof org.gradle.api.artifacts.repositories.MavenArtifactRepository &&
      repository.url?.host == "repo.maven.apache.org") {
    repository.setUrl("https://maven-central.storage-download.googleapis.com/maven2/")
  }
}
beforeSettings { settings ->
  settings.dependencyResolutionManagement.repositories.all(redirectCentral)
  settings.pluginManagement.repositories.all(redirectCentral)
  settings.pluginManagement.repositories {
    maven {
      url = uri(${JSON.stringify(url)})
      content {
        includeGroup("org.gradle.toolchains")
        includeGroup("org.gradle.toolchains.foojay-resolver-convention")
        includeGroup("com.ncorti.ktfmt.gradle")
      }
    }
    maven { url = uri("https://maven-central.storage-download.googleapis.com/maven2/") }
  }
}
beforeProject { project ->
  project.buildscript.repositories.all(redirectCentral)
  project.repositories.all(redirectCentral)
  project.buildscript.repositories {
    google {
      content {
        includeGroupByRegex("com\\\\.android(\\\\..*)?")
        includeGroupByRegex("androidx(\\\\..*)?")
        includeGroupByRegex("com\\\\.google\\\\.testing\\\\.platform(\\\\..*)?")
      }
    }
    maven { url = uri("https://maven-central.storage-download.googleapis.com/maven2/") }
  }
  project.repositories {
    google()
    maven { url = uri("https://maven-central.storage-download.googleapis.com/maven2/") }
  }
}
`);
  console.log('Configured local Foojay plugin repository for Android build.');
}
