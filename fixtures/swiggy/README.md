# fixtures/swiggy

Owner: Pruthvi (D3)

Mock Swiggy data. Every file marked mock data.

## Real Swiggy data

- `mcp-tools.json`: the tools each Swiggy MCP server offers, with their schemas. Rewritten at every live connection in development.
- `recorded/`: short samples of real answers (16 Dec 2026), used by `tests/unit/swiggy/mcp.test.ts`. Only listed fields were copied. **Never save a whole answer here:** even the food cart holds the account's name and home address.
