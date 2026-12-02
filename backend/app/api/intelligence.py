from fastapi import APIRouter, HTTPException

from app.services.intelligence.domain_adapter import enrich_domain
from intelligence.domain.validation import DomainValidationError
from intelligence.schemas.combined import CombinedIntelligenceResult

router = APIRouter(prefix="/intelligence", tags=["intelligence"])


@router.get("/{domain:path}", response_model=CombinedIntelligenceResult)
async def get_intelligence(domain: str) -> CombinedIntelligenceResult:
    try:
        return await enrich_domain(domain)
    except DomainValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Intelligence collection failed") from exc
