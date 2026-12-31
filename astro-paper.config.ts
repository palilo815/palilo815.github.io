import { defineAstroPaperConfig } from "./src/types/config";

export default defineAstroPaperConfig({
  site: {
    url: "https://palilo815.github.io/",
    title: "palilo's",
    description: "Bits and pieces",
    author: "palilo's",
    profile: "https://github.com/palilo815",
    lang: "en",
    timezone: "Asia/Seoul",
  },
  socials: [
    {
      name: "github",
      url: "https://github.com/palilo815",
      linkTitle: "GitHub",
    },
    {
      name: "codeforces",
      url: "https://codeforces.com/profile/palilo",
      linkTitle: "Codeforces",
    },
    {
      name: "atcoder",
      url: "https://atcoder.jp/users/palilo",
      linkTitle: "AtCoder",
    },
    { name: "mail", url: "mailto:palilo@protonmail.com", linkTitle: "Email" },
  ],
});
