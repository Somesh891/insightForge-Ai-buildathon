import os
import json
from pathlib import Path
from collections import defaultdict

from dotenv import load_dotenv
from groq import Groq

from app.core.supabase import supabase


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "llama-3.3-70b-versatile"
)

CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0"


# ==========================================
# AI INSIGHTS SERVICE
# ==========================================

class AIInsightsService:

    def __init__(self):

        if not GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY is missing.")

        self.client = Groq(api_key=GROQ_API_KEY)

    # --------------------------------------
    # FETCH CREATOR PROFILE
    # --------------------------------------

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

    # --------------------------------------
    # FETCH ALL SYNCHRONIZED POSTS
    # --------------------------------------

    def get_creator_posts(self, creator_id):

        response = (
            supabase.table("posts")
            .select(
                "instagram_media_id,caption,media_type,"
                "published_at,reach,likes,comments,saves,shares"
            )
            .eq("creator_id", creator_id)
            .order("reach", desc=True)
            .range(0, 999)
            .execute()
        )

        return response.data or []

    # --------------------------------------
    # CALCULATE ANALYTICS
    # --------------------------------------

    def calculate_analytics(self, posts):

        if not posts:
            raise ValueError("No synchronized posts found.")

        total_posts = len(posts)

        total_reach = sum(
            post.get("reach") or 0 for post in posts
        )

        total_likes = sum(
            post.get("likes") or 0 for post in posts
        )

        total_comments = sum(
            post.get("comments") or 0 for post in posts
        )

        total_saves = sum(
            post.get("saves") or 0 for post in posts
        )

        total_shares = sum(
            post.get("shares") or 0 for post in posts
        )

        total_interactions = (
            total_likes
            + total_comments
            + total_saves
            + total_shares
        )

        engagement_rate = (
            (total_interactions / total_reach) * 100
            if total_reach > 0 else 0
        )

        # Group posts by format

        format_data = defaultdict(lambda: {
            "posts": 0,
            "reach": 0,
            "likes": 0,
            "comments": 0,
            "saves": 0,
            "shares": 0
        })

        for post in posts:

            media_type = post.get("media_type") or "UNKNOWN"

            item = format_data[media_type]

            item["posts"] += 1
            item["reach"] += post.get("reach") or 0
            item["likes"] += post.get("likes") or 0
            item["comments"] += post.get("comments") or 0
            item["saves"] += post.get("saves") or 0
            item["shares"] += post.get("shares") or 0

        format_analysis = {}

        for media_type, data in format_data.items():

            format_analysis[media_type] = {
                **data,
                "average_reach": round(
                    data["reach"] / data["posts"], 2
                ),
                "average_likes": round(
                    data["likes"] / data["posts"], 2
                )
            }

        # Top performing posts

        top_posts = []

        for post in posts[:10]:

            top_posts.append({
                "caption": (post.get("caption") or "")[:250],
                "media_type": post.get("media_type"),
                "reach": post.get("reach") or 0,
                "likes": post.get("likes") or 0,
                "comments": post.get("comments") or 0,
                "saves": post.get("saves") or 0,
                "shares": post.get("shares") or 0
            })

        return {
            "total_posts": total_posts,
            "total_reach": total_reach,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_saves": total_saves,
            "total_shares": total_shares,
            "total_interactions": total_interactions,
            "engagement_rate": round(engagement_rate, 2),
            "format_analysis": format_analysis,
            "top_performing_posts": top_posts
        }

    # --------------------------------------
    # GENERATE AI INSIGHTS
    # --------------------------------------

    def generate_insights(self, creator_id=CREATOR_ID):

        profile = self.get_creator_profile(creator_id)

        posts = self.get_creator_posts(creator_id)

        analytics = self.calculate_analytics(posts)

        creator_context = {
            "creator": {
                "username": profile.get("username"),
                "niche": profile.get("niche"),
                "followers": profile.get("followers_count")
            },
            "analytics": analytics
        }

        system_prompt = """
You are InsightForge AI, an expert creator intelligence
and social media analytics strategist.

Your job is to analyze real Instagram performance data
and generate highly specific, evidence-based insights.

IMPORTANT RULES:

1. Use only the supplied analytics.
2. Never invent statistics or performance figures.
3. Distinguish observations from hypotheses.
4. Compare content formats using the supplied metrics.
5. Identify patterns in captions and content topics.
6. Avoid generic social media advice.
7. Give practical recommendations the creator can act on.
8. If the available data is insufficient for a conclusion,
   explicitly mention that limitation.

Generate your response using these sections:

## Performance Overview
Summarize the creator's performance.

## Content Intelligence
Identify patterns in successful content topics and formats.

## Engagement Intelligence
Explain what the engagement metrics suggest.

## What's Working
Identify the strongest observed content patterns.

## Growth Opportunities
Identify realistic opportunities supported by the data.

## Recommended Content Strategy
Suggest five specific content ideas based on the
creator's niche and observed performance.

## Strategic Verdict
Give one concise, high-value recommendation.
"""

        user_prompt = f"""
Analyze this creator's actual Instagram performance data.

{json.dumps(creator_context, indent=2, default=str)}

Generate a detailed creator intelligence report.
Use actual figures where relevant.
"""

        completion = self.client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": user_prompt
                }
            ],
            temperature=0.4,
            max_completion_tokens=1800
        )

        insights = completion.choices[0].message.content

        return {
            "success": True,
            "creator": profile.get("username"),
            "data_source": "Supabase PostgreSQL",
            "ai_provider": "Groq",
            "model": GROQ_MODEL,
            "analytics": analytics,
            "insights": insights
        }