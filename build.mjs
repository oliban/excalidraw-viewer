import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/viewer.js"],
  bundle: true,
  outfile: "dist/viewer.js",
  format: "iife",
  target: "es2020",
  minify: false,
  sourcemap: true,
  loader: {
    ".woff2": "file",
    ".woff": "file",
    ".ttf": "file",
  },
  define: {
    "process.env.NODE_ENV": '"production"',
  },
});

console.log("Built dist/viewer.js");
