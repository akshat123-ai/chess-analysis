# Troubleshooting

## pnpm/Node
- Ensure Node >= 20 is installed.
- Install pnpm via `npm i -g pnpm`.
- **Windows Paths with Spaces**: The workspace is located at `d:\app\chess engine`. We need to be careful with paths containing spaces in scripts. In `package.json`, scripts use quotes around paths if necessary.
