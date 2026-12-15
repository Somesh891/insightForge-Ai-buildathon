import os
import json
import re
import asyncio
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote_plus, urlparse

import httpx
from dotenv import load_dotenv
from groq import Groq

from app.core.supabase import supabase


BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY")


class BrandDiscoveryService:

    def __init__(self):
        if not GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY is missing in backend/.env.")
        if not TAVILY_API_KEY:
            raise ValueError("TAVILY_API_KEY is missing in backend/.env.")

        self.client = Groq(api_key=GROQ_API_KEY)

    # -----------------------------------------
    # CREATOR DATA
    # -----------------------------------------

    def get_creator_profile(self, creator_id):

        response = (
            supabase.table("creator_profiles")
            .select("*")
            .eq("id", creator_id)
            .limit(1)
            .execute()
        )

        if not response.data:
            raise ValueError("Creator profile not found.")

        return response.data[0]

    def get_creator_posts(self, creator_id):

        response = (
            supabase.table("posts")
            .select(
                "caption,media_type,published_at,reach,"
                "likes,comments,saves,shares"
            )
            .eq("creator_id", creator_id)
            .order("published_at", desc=True)
            .range(0, 199)
            .execute()
        )

        return response.data or []

    def build_creator_context(self, profile, posts, upcoming_content):

        total_reach = sum(p.get("reach") or 0 for p in posts)

        interactions = sum(
            (p.get("likes") or 0)
            + (p.get("comments") or 0)
            + (p.get("saves") or 0)
            + (p.get("shares") or 0)
            for p in posts
        )

        engagement_rate = (
            round(interactions / total_reach * 100, 2)
            if total_reach else 0
        )

        top_posts = sorted(
            posts,
            key=lambda p: p.get("reach") or 0,
            reverse=True
        )[:10]

        return {
            "profile": {
                "username": profile.get("username"),
                "name": profile.get("full_name"),
                "niche": profile.get("niche"),
                "bio": (profile.get("bio") or "")[:350],
                "followers": profile.get("followers_count", 0)
            },
            "performance": {
                "posts_analyzed": len(posts),
                "average_reach": round(
                    total_reach / len(posts), 2
                ) if posts else 0,
                "engagement_rate": engagement_rate,
                "total_interactions": interactions
            },
            "top_content": [
                {
                    "caption": (p.get("caption") or "")[:160],
                    "reach": p.get("reach") or 0,
                    "media_type": p.get("media_type")
                }
                for p in top_posts[:5]
            ],
            "upcoming_content": upcoming_content
        }

    # -----------------------------------------
    # WEB BRAND DISCOVERY
    # -----------------------------------------

    async def search_web(self, query, limit=10):
        """
        Search the public web through Tavily and normalize its JSON results.
        """
        url = "https://api.tavily.com/search"

        payload = {
            "api_key": TAVILY_API_KEY,
            "query": query,
            "search_depth": "basic",
            "topic": "general",
            "max_results": limit,
            "include_answer": False,
            "include_raw_content": False
        }

        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(url, json=payload)

        if response.status_code >= 400:
            raise ValueError(
                f"Tavily search failed (HTTP {response.status_code}): "
                f"{response.text[:500]}"
            )

        try:
            data = response.json()
        except ValueError as error:
            raise ValueError("Tavily returned an invalid JSON response.") from error

        results = []
        seen_domains = set()

        for item in data.get("results", []):
            result_url = (item.get("url") or "").strip()
            if not result_url.startswith(("http://", "https://")):
                continue

            domain = urlparse(result_url).netloc.lower().removeprefix("www.")
            if not domain or domain in seen_domains:
                continue

            if any(
                blocked in domain
                for blocked in (
                    "wikipedia.org",
                    "youtube.com",
                    "facebook.com",
                    "instagram.com",
                    "linkedin.com",
                    "reddit.com",
                    "tiktok.com",
                    "pinterest.com"
                )
            ):
                continue

            seen_domains.add(domain)
            results.append({
                "title": (item.get("title") or "").strip(),
                "url": result_url,
                "domain": domain,
                "snippet": (item.get("content") or "").strip(),
                "score": item.get("score")
            })

            if len(results) >= limit:
                break

        return results

    async def discover_candidates(self, creator_context):

        profile = creator_context["profile"]
        niche = profile.get("niche") or "content creation"
        upcoming = creator_context.get("upcoming_content") or ""

        queries = [
            f"brands companies products related to {niche}",
            f"companies products for {niche} enthusiasts",
        ]

        if upcoming:
            queries.append(
                f"brands products related to {upcoming}"
            )

        search_tasks = [
            self.search_web(query, limit=5)
            for query in queries
        ]

        search_results = await asyncio.gather(
            *search_tasks,
            return_exceptions=True
        )

        candidates = []
        seen = set()
        search_errors = []

        for query, results in zip(queries, search_results):
            if isinstance(results, Exception):
                search_errors.append(f"{query}: {results}")
                continue

            for result in results:
                domain = result["domain"]
                if domain in seen:
                    continue
                seen.add(domain)
                # Keep the model input compact while retaining useful evidence.
                candidates.append({
                    "title": result.get("title", "")[:120],
                    "url": result.get("url", ""),
                    "domain": domain,
                    "snippet": result.get("snippet", "")[:350]
                })
                if len(candidates) >= 12:
                    break

        if not candidates:
            if search_errors:
                details = " | ".join(search_errors[:3])
                raise ValueError(f"Tavily could not return search results: {details}")
            raise ValueError(
                "Tavily returned no usable web results for these queries. "
                "Try a more specific niche or upcoming-content description."
            )

        return candidates

    # -----------------------------------------
    # AI COMPATIBILITY ANALYSIS
    # -----------------------------------------

    def analyze_matches(self, creator_context, candidates):
        """Rank a compact set of web-discovered brands against creator context."""
        system_prompt = """You are InsightForge's Creator-Brand Intelligence Engine.
Select only brands present in the supplied web results. Rank natural fit using niche,
audience (only if known), historical content, upcoming content, product relevance,
and realistic sponsorship integration. Never invent brands, URLs, metrics, or
campaign activity. Do not assume brands are seeking creators. If evidence is weak,
lower confidence. Return ONLY valid JSON in this shape:
{"matches":[{"brand_name":"","website":"","industry":"","description":"",
"match_score":0,"match_reason":"","audience_fit":"","content_fit":"",
"integration_idea":"","confidence":"low|medium|high"}]}
Return at most 8 matches."""

        # Compact JSON avoids wasting tokens on indentation and oversized snippets.
        compact_creator = {
            "profile": creator_context.get("profile", {}),
            "performance": creator_context.get("performance", {}),
            "top_content": creator_context.get("top_content", [])[:5],
            "upcoming_content": (creator_context.get("upcoming_content") or "")[:500]
        }
        compact_candidates = candidates[:12]
        user_prompt = (
            "CREATOR CONTEXT:\n" + json.dumps(compact_creator, separators=(",", ":"), default=str)
            + "\nWEB-DISCOVERED BRANDS:\n"
            + json.dumps(compact_candidates, separators=(",", ":"), default=str)
            + "\nReturn the most relevant matches."
        )

        completion = self.client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.2,
            max_completion_tokens=1800,
            response_format={"type": "json_object"}
        )

        content = completion.choices[0].message.content
        result = json.loads(content)
        return result.get("matches", [])

    # -----------------------------------------
    # SAVE DISCOVERED BRANDS
    # -----------------------------------------

    def save_brands(self, matches):

        saved = []

        for match in matches:

            name = (match.get("brand_name") or "").strip()
            website = (match.get("website") or "").strip()

            if not name:
                continue

            # Avoid duplicate brand records by name.
            existing = (
                supabase.table("brands")
                .select("id,name,website")
                .ilike("name", name)
                .limit(1)
                .execute()
            )

            if existing.data:
                saved.append(existing.data[0])
                continue

            response = (
                supabase.table("brands")
                .insert({
                    "name": name,
                    "industry": match.get("industry"),
                    "website": website or None,
                    "description": match.get("description")
                })
                .execute()
            )

            if response.data:
                saved.append(response.data[0])

        return saved

    # -----------------------------------------
    # MAIN DISCOVERY WORKFLOW
    # -----------------------------------------

    async def discover_brands(
        self,
        creator_id,
        upcoming_content
    ):

        profile = self.get_creator_profile(creator_id)
        posts = self.get_creator_posts(creator_id)

        creator_context = self.build_creator_context(
            profile,
            posts,
            upcoming_content
        )

        candidates = await self.discover_candidates(
            creator_context
        )

        matches = self.analyze_matches(
            creator_context,
            candidates
        )

        matches = sorted(
            matches,
            key=lambda item: item.get("match_score", 0),
            reverse=True
        )

        saved_brands = self.save_brands(matches)

        return {
            "success": True,
            "creator": profile.get("username"),
            "upcoming_content": upcoming_content,
            "brands_discovered": len(matches),
            "brands_saved": len(saved_brands),
            "matches": matches
        }