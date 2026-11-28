# LINE OA Entry Point and Serverless Architecture Under 100 THB/Month

Status: accepted

To satisfy both the zero-install requirement and the ≤ 100 THB/month operating cost cap for 100 Explorers, Chiang Mai Pulse uses LINE Official Account (Reply API, which is free and unlimited) as the sole Explorer interface, backed by free-tier serverless functions, a free-tier database, and response caching around a low-cost LLM (Gemini Flash-Lite). We rejected building a native mobile app or using LINE Push messages for discovery because app installation creates friction for everyday users and Push API quotas would break the 100 THB/month budget.
