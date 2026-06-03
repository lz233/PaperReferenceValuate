# Paper Reference Valuate

An open-source project for evaluating the validity of academic paper references.

## Prerequisites

- Node.js 20+
- pnpm 9+

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Copy `.env.example` to `.env.local` and add your access code and default configurations (optional).

## Development

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Production Build

```bash
pnpm build
pnpm start
```

## Features

- **Upload PDFs**: Extract text and parse academic references from the document.
- **Reference Verification**: Check the existence of references across academic databases and the web using Jina AI and Exa AI search tools.
- **Multi-language Support**: English and Chinese interfaces.
- **Access Control**: Secure your site using a custom access code.
