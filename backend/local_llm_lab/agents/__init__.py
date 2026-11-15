"""AI agents for Local LLM Lab.

- Tutor (read-only tools): explains what is happening, using live measurements.
- Operator (pipeline tools, each side effect approved by the user): plans and runs steps toward a goal.

Both run on a cloud LLM (DeepSeek) through LangGraph. The local models are what they explain and operate;
they are too small to drive an agent themselves. Safety rules are enforced in guardrails.py, in code.
"""
