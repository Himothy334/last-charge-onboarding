/** @type {import('next').NextConfig} */
module.exports = {
  experimental: { serverComponentsExternalPackages: ['pdfjs-dist', 'tesseract.js'] },
};
