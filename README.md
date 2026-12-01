# FitCheck

Take or upload an outfit photo, get a score and a one-line verdict, then save the result card as a PNG. FitCheck uses Next.js App Router, Tailwind CSS, Gemini 3.1 Flash-Lite, and html-to-image.

## Run locally

You’ll need Node.js 22 or newer and a [Google AI Studio API key](https://aistudio.google.com/apikey).

1. In this folder, run `npm ci`.
2. Copy `.env.example` to `.env.local` and fill in `GEMINI_API_KEY`.
3. Run `npm run dev` and open [FitCheck on localhost](http://localhost:3000).

Camera access works on `localhost` and HTTPS. For a phone on the same network, use an HTTPS deployment. Run `npm run build` and then `npm start` to check the production build locally.

## Deploy

**Vercel**

1. Push this folder to a Git repository and import it as a Next.js project on Vercel. Select this folder as the root if it sits inside a larger repository.
2. Set `GEMINI_API_KEY` in the project’s Environment Variables for each environment you’ll use.
3. Deploy and open the HTTPS URL. [Vercel project setup](https://vercel.com/docs/getting-started-with-vercel/import)

**Cloudflare Workers**

1. Follow the OpenNext existing-app setup to install the Workers deployment adapter and create its Wrangler configuration. Use the adapter’s default configuration without an R2 cache binding. [OpenNext setup for Cloudflare](https://opennext.js.org/cloudflare/get-started)
2. Run `npx opennextjs-cloudflare build` and `npx opennextjs-cloudflare deploy` from the project folder.
3. Set the Worker secret with `npx wrangler secret put GEMINI_API_KEY` and open the Worker’s HTTPS URL.

## Photo handling

Use Gemini Free Tier only with non-identifying outfit photos. Keep faces, name tags, addresses, and other identifying details out of the frame. Google may use free-tier submissions to improve its products. [Gemini API terms](https://ai.google.dev/gemini-api/terms)

FitCheck handles photos in memory and sends the resized JPEG to Gemini for rating. FitCheck does not persist or log photos. The browser writes the PNG only when you select **Save card**.

## Project structure

```text
fitcheck/
├── app/
│   ├── api/rate/route.js   # POST { image } → { score, line }
│   ├── globals.css        # Tailwind and the reference-inspired styling
│   ├── layout.jsx
│   └── page.jsx           # Camera and result screens
├── public/                # Viewfinder still, icons, texture, and font
├── .env.example
├── .gitignore
├── next.config.mjs
├── package.json
├── package-lock.json
├── postcss.config.mjs
└── README.md
```
