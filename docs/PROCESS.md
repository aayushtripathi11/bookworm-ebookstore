# Process, video script and git steps

This follows the capstone "Front-End Development Workflow with IBM BOB/KIRO" (Steps 1 to 9).

## How each step was done

| Step | What was done with the agentic IDE |
|---|---|
| 1. Prepare UI reference images | The wireframes (catalogue, product detail, cart and address, payment, confirmation) were the reference. Screens were organised as Home/Catalogue, Product, Cart/Checkout, Payment and Confirmation. |
| 2. Open IBM Bob | Started a new session in an empty folder. Chose React as the framework and Tailwind for styling. |
| 3. Provide screenshots and a prompt | Gave Bob the wireframes with a prompt such as: *"Generate a responsive React + Tailwind bookstore frontend from these screenshots using reusable components (BookCard, BookCover, Navbar, CategorySidebar), a dark theme, and React Router."* |
| 4. Generate frontend code | Bob generated the page layouts, reusable components, Tailwind theme tokens and the routing structure. Book covers are generated from seeded colours, so no image assets are needed. |
| 5. Review generated code | Checked component structure, folder layout (`components`, `pages`, `context`, `hooks`, `lib`, `api`), responsiveness, naming and dark/light consistency. Removed duplicate and unused code. |
| 6. Set up the local project | Created the Vite project, installed dependencies and added the Express and PostgreSQL backend. Wired the frontend to the backend through the `/api` proxy. |
| 7. Run and test locally | Ran the dev servers and checked buttons, forms, navigation and the cart-to-payment flow at desktop and mobile widths. The `/api/health` check was verified manually. |
| 8. Improve and refine | Added loading, error and empty states and form validation. Fixed the Tailwind v4 `@utility` issue and the React 19 lint findings (derived state instead of effect-driven `setState`). Cleaned up CSS. |
| 9. Git check-in | Done by the learner. Commands are below. |

## Where the AI helped beyond the UI

- **Data model** (designed from the wireframes): see `docs/data-model.md`.
- **OpenAPI spec**: `docs/openapi.yaml`, kept consistent with the Zod schemas.
- **Backend services**: auth, catalogue and search, recommendations (category affinity from order history), server-side pricing, atomic checkout, and cancellation within 48 hours.
- **Tests**: the API suite (auth, catalogue, pricing, checkout, cancellation, security behaviour) and the UI suite (cart, validation, login).
- **Problems found and fixed with the AI**: npm 10.8 crashed on a peer-dependency tree, some of the newest package versions need Node 22 or newer, and pg-mem needed explicit `::int` casts in `UPDATE ... SET x = x - $1`.

## About 3-minute video outline

1. **0:00 to 0:20, Goal.** The online bookstore, the capstone use case and the tools: IBM Bob, React, Tailwind, Express and PostgreSQL.
2. **0:20 to 1:00, Prompting from screenshots.** Show the wireframes and the prompt given to Bob. Show the generated components and pages.
3. **1:00 to 1:40, Review and refine.** Show one review catch, such as the lint rule that flagged `setState` inside an effect and the derived-state fix. Mention responsiveness and the theme toggle.
4. **1:40 to 2:30, Demo.** Browse a category, filter by brand, open a book (delivery date, related reads), add two books, apply `WELCOME100`, redeem gift points, pay, then cancel the order under My Orders.
5. **2:30 to 3:00, Quality and wrap-up.** Run the tests and the build, mention security (server-side pricing, no card storage, httpOnly cookie) and show the repo and PR.

## Git steps (you run these; nothing has been pushed)

`git init` has already been run locally and `.gitignore` is in place. Review the changes first, because `.env` files and `node_modules` are ignored.

```powershell
git status
git checkout -b feature/bookworm-ecommerce
git add .
git commit -m "feat: Book Worm e-bookstore (React + Tailwind frontend, Express + PostgreSQL backend)"
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin feature/bookworm-ecommerce
```

Then open a Pull Request on GitHub and give your manager access to the repository.

## Submission checklist

- [ ] Video is about 3 minutes and describes the steps you took with Bob.
- [ ] GitHub repository link is ready.
- [ ] Click "Mark Complete" on the Capstone Project tile, then submit the video and repo link via the next tile.

## Not done or not verified

- **Containers.** The Dockerfile and compose file could not be built here, because Docker and Podman are not installed. Confirm the Red Hat image names and tags you have access to (`ubi9/nodejs-22-minimal`, `rhel9/postgresql-16`) before building.
- **Real PostgreSQL.** The API tests and demo run on pg-mem, which is Postgres-compatible, not on a real PostgreSQL server. `schema.sql` uses standard SQL, but run the app once against a real database.
- **Local smoke test.** Skipped by request. Only `/api/health` was checked manually.
- **ICA test-case generator agent.** The capstone suggests an ICA agent for test generation. Tests here were written with Bob instead, so run an ICA agent yourself if your manager wants it.
- **Cloud deployment.** Local only. There are no ROSA or ROKS manifests.
