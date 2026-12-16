const { build, version } = require('../package.json');
module.exports = {
  ...build,
  directories: { ...build.directories, output: 'dist/'+version }
};
