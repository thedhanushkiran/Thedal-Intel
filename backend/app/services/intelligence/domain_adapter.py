import asyncio

from intelligence.schemas.combined import CombinedIntelligenceResult
from intelligence.service import collect_combined_intelligence

__all__ = ["enrich_domain"]


async def enrich_domain(domain: str) -> CombinedIntelligenceResult:
    return await asyncio.to_thread(collect_combined_intelligence, domain)
