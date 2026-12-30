const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// pdf.js est embarqué comme un fichier (et non comme du code de l'application)
config.resolver.assetExts.push('pdfjs');

module.exports = config;
