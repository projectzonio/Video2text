const ffmpeg = require('ffmpeg-static');
console.log('FFMPEG Path:', ffmpeg);
const fs = require('fs');
console.log('Exists:', fs.existsSync(ffmpeg));
