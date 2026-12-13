const { build } = require('../package.json');
module.exports = {
  ...build,
  extraResources: [
    ...build.extraResources,
    { from: 'target/release/jozmoz-worker.exe', to: 'jozmoz-worker.exe' }
  ],
  directories: { ...build.directories, output: 'dist/rust' }
};
