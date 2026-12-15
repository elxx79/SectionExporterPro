// На стандартном домене GitHub Pages определяем владельца и имя проекта из URL.
const { hostname, pathname } = window.location;
const owner = hostname.endsWith(".github.io") ? hostname.split(".")[0] : "";
const project = pathname.split("/")[1];
export const REPO_SHORT = owner
  ? owner + "/" + (project && project !== "index.html" ? project : hostname)
  : "elxx79/SectionExporterPro";
export const REPO_URL = "https://github.com/" + REPO_SHORT;
