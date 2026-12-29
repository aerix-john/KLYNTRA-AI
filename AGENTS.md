# Working rules for AI engineers

Read `docs/AUDIT.md` first. It holds the plan.

- One task, one branch, one pull request. Never push to `main`.
- A different assistant reviews; the founder merges.
- Run `python -m unittest -v` and paste the result. Never claim an unrun test passed.
- Standard library only unless the pull request explains why a dependency is needed.
- The repository is public: no keys, customer data or private business information.
- Check for existing code before adding more.
