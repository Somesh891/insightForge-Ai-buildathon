import os
import json
import re
import logging
import statistics
import uuid

from pathlib import Path
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from groq import Groq

from app.core.supabase import supabase


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

METRIC_FIELDS = ("likes", "comments", "saves", "shares")
PAGE_SIZE = 1000

logger = logging.getLogger(__name__)


class ContentIntelligenceService:
    """Analytics and AI strategy generation for a connected Instagram creator."""

    def __init__(self):
        if not GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY is missing.")

        self.client = Groq(api_key=GROQ_API_KEY)

    # ======================================
    # DATA RETRIEVAL
    # ======================================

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
        """Fetch all available synced posts in pages."""

        rows = []
        start = 0

        fields = (
            "instagram_media_id,caption,media_type,published_at,"
            "reach,likes,comments,saves,shares"
        )

        while True:
            response = (
                supabase.table("posts")
                .select(fields)
                .eq("creator_id", creator_id)
                .order("published_at", desc=True)
                .range(start, start + PAGE_SIZE - 1)
                .execute()
            )

            batch = response.data or []
            rows.extend(batch)

            if len(batch) < PAGE_SIZE:
                break

            start += PAGE_SIZE

        return rows

    # ======================================
    # SHARED HELPERS
    # ======================================

    @staticmethod
    def normalize_text(value):
        """Normalize captions while preserving searchable hashtag forms."""

        if not value:
            return ""

        value = str(value)

        value = re.sub(
            r"https?://\S+|www\.\S+",
            " ",
            value
        )

        value = re.sub(r"@\w+", " ", value)

        def expand_hashtag(match):
            token = match.group(1)

            split = re.sub(
                r"(?<=[a-z])(?=[A-Z])",
                " ",
                token
            )

            compact = re.sub(r"\s+", "", split)

            return f" {split} {compact} "

        value = re.sub(
            r"#(\w+)",
            expand_hashtag,
            value
        )

        value = value.lower()

        value = re.sub(
            r"[^a-z0-9\s]",
            " ",
            value
        )

        return re.sub(
            r"\s+",
            " ",
            value
        ).strip()

    @staticmethod
    def _phrase_pattern(keyword):
        """Match common singular and plural forms of keywords."""

        words = re.sub(
            r"\s+",
            " ",
            keyword.lower().strip()
        ).split()

        if not words:
            return None

        last = words[-1]

        if last.endswith("y") and len(last) > 2:
            tail = (
                re.escape(last[:-1])
                + r"(?:y|ies)"
            )
        else:
            tail = (
                re.escape(last)
                + r"(?:s|es)?"
            )

        preceding = [
            re.escape(word)
            for word in words[:-1]
        ]

        phrase = r"\s+".join(preceding + [tail])

        return r"(?<!\w)" + phrase + r"(?!\w)"

    @classmethod
    def _keyword_matches(cls, text, keyword):
        """Match phrases, plurals and compact hashtags."""

        if not text or not keyword:
            return False

        normalized_text = cls.normalize_text(text)

        normalized_keyword = cls.normalize_text(keyword)

        if not normalized_keyword:
            return False

        pattern = cls._phrase_pattern(normalized_keyword)

        if pattern and re.search(pattern, normalized_text):
            return True

        # Handles lowercase compact hashtags such as #blackhole.
        compact_keyword = normalized_keyword.replace(" ", "")

        if compact_keyword:
            compact_pattern = (
                r"(?<!\w)"
                + re.escape(compact_keyword)
                + r"(?:s|es)?"
                + r"(?!\w)"
            )

            if re.search(compact_pattern, normalized_text):
                return True

        return False

    @staticmethod
    def parse_timestamp(value):
        if not value:
            return None

        try:
            parsed = datetime.fromisoformat(
                str(value).replace("Z", "+00:00")
            )

            if parsed.tzinfo is None:
                parsed = parsed.replace(
                    tzinfo=timezone.utc
                )

            return parsed.astimezone(timezone.utc)

        except (
            ValueError,
            TypeError,
            AttributeError
        ):
            return None

    @staticmethod
    def metric_value(post, metric):
        value = post.get(metric)

        if value is None:
            return None

        try:
            return max(0, float(value))

        except (TypeError, ValueError):
            return None

    @classmethod
    def calculate_interactions(cls, post):
        """Sum observed interactions without treating missing values as zero."""

        values = [
            cls.metric_value(post, field)
            for field in METRIC_FIELDS
        ]

        observed = [
            value
            for value in values
            if value is not None
        ]

        return (
            round(sum(observed), 2)
            if observed
            else None
        )

    @classmethod
    def metric_coverage(cls, posts):
        coverage = {}

        for field in ("reach",) + METRIC_FIELDS:
            coverage[field] = sum(
                1
                for post in posts
                if cls.metric_value(post, field) is not None
            )

        coverage["posts_with_all_interaction_metrics"] = sum(
            1
            for post in posts
            if all(
                cls.metric_value(post, field) is not None
                for field in METRIC_FIELDS
            )
        )

        coverage["posts_with_any_interaction_metric"] = sum(
            1
            for post in posts
            if any(
                cls.metric_value(post, field) is not None
                for field in METRIC_FIELDS
            )
        )

        return coverage

    @classmethod
    def summarize_posts(cls, posts):
        """Calculate totals and engagement using consistent post populations."""

        reach_values = []
        eligible_posts = []

        for post in posts:
            reach = cls.metric_value(post, "reach")

            if reach is not None:
                reach_values.append(reach)

            has_all_interactions = all(
                cls.metric_value(post, field) is not None
                for field in METRIC_FIELDS
            )

            if reach is not None and has_all_interactions:
                eligible_posts.append(post)

        total_reach = round(
            sum(reach_values),
            2
        )

        eligible_reach = round(
            sum(
                cls.metric_value(post, "reach")
                for post in eligible_posts
            ),
            2
        )

        interaction_values = [
            cls.calculate_interactions(post)
            for post in eligible_posts
        ]

        total_interactions = round(
            sum(interaction_values),
            2
        )

        return {
            "posts_count": len(posts),

            "posts_with_reach": len(reach_values),

            "posts_with_any_interaction_data": sum(
                1
                for post in posts
                if cls.calculate_interactions(post) is not None
            ),

            "posts_with_complete_interaction_data": sum(
                1
                for post in posts
                if all(
                    cls.metric_value(post, field) is not None
                    for field in METRIC_FIELDS
                )
            ),

            "posts_used_for_engagement_rate": len(eligible_posts),

            "total_reach": total_reach,

            "reach_for_posts_with_complete_interactions": eligible_reach,

            "average_reach": round(
                total_reach / len(reach_values),
                2
            ) if reach_values else None,

            "total_interactions_for_complete_posts": total_interactions,

            "average_interactions_for_complete_posts": round(
                total_interactions / len(eligible_posts),
                2
            ) if eligible_posts else None,

            "engagement_rate_by_reach": round(
                total_interactions / eligible_reach * 100,
                2
            ) if eligible_reach else None,
        }

    # ======================================
    # CANONICAL TOPIC CLASSIFICATION
    # ======================================

    @staticmethod
    def get_topic_taxonomy(niche):
        niche = (niche or "").lower()

        if any(
            word in niche
            for word in ("science", "physics", "astronomy")
        ):
            return {
                "Physics": [
                    "physics",
                    "relativity",
                    "gravity",
                    "thermodynamics",
                    "particle physics",
                ],

                "Quantum Physics": [
                    "quantum",
                    "quantum mechanics",
                    "quantum physics",
                    "qubit",
                    "superposition",
                    "entanglement",
                ],

                "Astronomy & Space": [
                    "astronomy",
                    "astrophysics",
                    "black hole",
                    "galaxy",
                    "nebula",
                    "solar system",
                    "exoplanet",
                    "wormhole",
                    "multiverse",
                    "neutron star",
                    "white dwarf",
                    "supernova",
                    "pulsar",
                    "cosmic microwave background",
                ],

                "Space Exploration": [
                    "nasa",
                    "isro",
                    "spacex",
                    "voyager",
                    "apollo",
                    "mars rover",
                    "space mission",
                    "rocket",
                    "satellite",
                    "astronaut",
                ],

                "Science & Experiments": [
                    "experiment",
                    "experimental physics",
                    "controlled experiment",
                    "laboratory experiment",
                    "scientific method",
                    "lab experiment",
                ],

                "Nuclear Science": [
                    "nuclear",
                    "radioactive",
                    "radiation",
                    "fission",
                    "fusion",
                    "uranium",
                ],

                "Technology & AI": [
                    "technology",
                    "artificial intelligence",
                    "machine learning",
                    "robotics",
                    "computer",
                    "quantum computing",
                    "ai model",
                ],

                "Mathematics": [
                    "mathematics",
                    "mathematical",
                    "equation",
                    "theorem",
                    "geometry",
                    "calculus",
                    "number theory",
                ],

                "Biology & Life Science": [
                    "biology",
                    "human body",
                    "dna",
                    "genetics",
                    "evolution",
                    "cell",
                    "neuron",
                ],

                "Science in Fiction": [
                    "iron man",
                    "marvel",
                    "avengers",
                    "sci fi",
                    "science fiction",
                    "interstellar",
                    "oppenheimer",
                ],
            }

        if "technology" in niche or "tech" in niche:
            return {
                "Artificial Intelligence": [
                    "artificial intelligence",
                    "machine learning",
                    "deep learning",
                    "generative ai",
                    "llm",
                ],

                "Software & Programming": [
                    "software",
                    "programming",
                    "coding",
                    "python",
                    "javascript",
                    "developer",
                ],

                "Robotics": [
                    "robot",
                    "robotics",
                    "automation",
                ],

                "Consumer Technology": [
                    "smartphone",
                    "laptop",
                    "gadget",
                    "consumer tech",
                ],

                "Cybersecurity": [
                    "cybersecurity",
                    "hacking",
                    "encryption",
                    "privacy",
                ],
            }

        if "fitness" in niche:
            return {
                "Strength Training": [
                    "strength",
                    "weightlifting",
                    "lifting",
                    "gym",
                    "muscle",
                ],

                "Workout & Fitness": [
                    "fitness",
                    "workout",
                    "exercise",
                    "training",
                    "cardio",
                ],

                "Nutrition": [
                    "nutrition",
                    "protein",
                    "diet",
                    "calories",
                    "meal",
                ],
            }

        if "fashion" in niche or "beauty" in niche:
            return {
                "Personal Style": [
                    "fashion",
                    "style",
                    "outfit",
                    "clothing",
                    "streetwear",
                ],

                "Beauty & Skincare": [
                    "beauty",
                    "skincare",
                    "makeup",
                    "cosmetics",
                    "haircare",
                ],
            }

        return {
            "General Content": [
                "creator",
                "content",
                "community",
            ]
        }
            # ======================================
    # TOPIC CLASSIFICATION
    # ======================================

    @staticmethod
    def get_topic_keywords(niche):
        """Return flattened topic keywords for compatibility."""

        taxonomy = ContentIntelligenceService.get_topic_taxonomy(niche)

        return [
            keyword
            for keywords in taxonomy.values()
            for keyword in keywords
        ]

    def extract_topics(self, posts, niche):
        """
        Assign one primary topic to each post.

        Posts without a caption or matching topic remain unclassified.
        """

        taxonomy = self.get_topic_taxonomy(niche)

        topic_data = defaultdict(list)
        unclassified_posts = []

        for post in posts:
            caption = self.normalize_text(
                post.get("caption") or ""
            )

            if not caption:
                unclassified_posts.append(post)
                continue

            topic_scores = {}

            for topic, keywords in taxonomy.items():
                matched = [
                    keyword
                    for keyword in keywords
                    if self._keyword_matches(caption, keyword)
                ]

                if not matched:
                    continue

                score = sum(
                    2
                    + len(keyword.split()) * 2
                    + min(len(keyword), 24) / 24
                    for keyword in matched
                )

                topic_scores[topic] = score

            if topic_scores:
                primary_topic = max(
                    topic_scores,
                    key=lambda topic: topic_scores[topic]
                )

                topic_data[primary_topic].append(post)

            else:
                unclassified_posts.append(post)

        return topic_data, unclassified_posts

    # ======================================
    # TOPIC ANALYSIS
    # ======================================

    def analyze_topics(self, posts, niche):
        topic_data, unclassified_posts = self.extract_topics(
            posts,
            niche
        )

        results = []

        for topic, topic_posts in topic_data.items():
            summary = self.summarize_posts(topic_posts)

            results.append({
                "topic": topic,

                "posts_count": len(topic_posts),

                "sample_strength": (
                    "strong" if len(topic_posts) >= 10
                    else "moderate" if len(topic_posts) >= 3
                    else "limited"
                ),

                "total_reach": summary["total_reach"],

                "average_reach": summary["average_reach"],

                "average_interactions": summary[
                    "average_interactions_for_complete_posts"
                ],

                "engagement_rate": summary[
                    "engagement_rate_by_reach"
                ],

                "posts_used_for_engagement_rate": summary[
                    "posts_used_for_engagement_rate"
                ],
            })

        strength_rank = {
            "strong": 2,
            "moderate": 1,
            "limited": 0,
        }

        results.sort(
            key=lambda item: (
                strength_rank[item["sample_strength"]],
                item["average_reach"]
                if item["average_reach"] is not None
                else -1,
            ),
            reverse=True,
        )

        classified_count = sum(
            len(items)
            for items in topic_data.values()
        )

        return {
            "topics": results,

            "classified_posts": classified_count,

            "unclassified_posts": len(unclassified_posts),

            "classification_coverage_percentage": round(
                classified_count / len(posts) * 100,
                2
            ) if posts else 0,
        }

    # ======================================
    # MEDIA FORMAT ANALYSIS
    # ======================================

    @staticmethod
    def normalize_media_type(media_type):
        """Normalize Instagram media types for creator-facing analytics."""
        value = (media_type or "UNKNOWN").upper().strip()

        if value == "CAROUSEL_ALBUM":
            return "CAROUSEL"

        if value == "VIDEO":
            return "REEL"

        return value

    def analyze_formats(self, posts):
        formats = defaultdict(list)

        for post in posts:
            media_type = self.normalize_media_type(
                post.get("media_type")
            )

            formats[media_type].append(post)

        results = []

        for media_type, items in formats.items():
            summary = self.summarize_posts(items)

            results.append({
                "media_type": media_type,

                "posts_count": len(items),

                "posts_with_reach": summary["posts_with_reach"],

                "average_reach": summary["average_reach"],

                "average_interactions": summary[
                    "average_interactions_for_complete_posts"
                ],

                "engagement_rate": summary[
                    "engagement_rate_by_reach"
                ],

                "posts_used_for_engagement_rate": summary[
                    "posts_used_for_engagement_rate"
                ],
            })

        return sorted(
            results,
            key=lambda item: (
                item["average_reach"]
                if item["average_reach"] is not None
                else -1
            ),
            reverse=True,
        )

    # ======================================
    # POST-LEVEL ANALYSIS
    # ======================================

    def _format_post(self, post):
        return {
            "post_id": post.get("instagram_media_id"),

            "caption": (post.get("caption") or "")[:300],

            "media_type": self.normalize_media_type(
                post.get("media_type")
            ),

            "published_at": post.get("published_at"),

            "reach": self.metric_value(post, "reach"),

            "likes": self.metric_value(post, "likes"),

            "comments": self.metric_value(post, "comments"),

            "saves": self.metric_value(post, "saves"),

            "shares": self.metric_value(post, "shares"),

            "interactions": self.calculate_interactions(post),

            "interaction_metrics_available": [
                field
                for field in METRIC_FIELDS
                if self.metric_value(post, field) is not None
            ],
        }

    def analyze_top_posts(self, posts, limit=10):
        ranked = sorted(
            posts,
            key=lambda post: (
                self.metric_value(post, "reach") is not None,
                self.metric_value(post, "reach") or -1,
            ),
            reverse=True,
        )

        return [
            self._format_post(post)
            for post in ranked[:limit]
        ]

    def analyze_latest_posts(self, posts, limit=20):
        ranked = sorted(
            posts,
            key=lambda post: (
                self.parse_timestamp(post.get("published_at"))
                or datetime.min.replace(tzinfo=timezone.utc)
            ),
            reverse=True,
        )

        return [
            self._format_post(post)
            for post in ranked[:limit]
        ]

    # ======================================
    # PERIOD ANALYSIS
    # ======================================

    def analyze_period_performance(self, posts):
        now = datetime.now(timezone.utc)

        periods = {}

        for days in (30, 60, 90):
            cutoff = now - timedelta(days=days)

            selected = [
                post
                for post in posts
                if (
                    self.parse_timestamp(post.get("published_at"))
                    is not None
                    and cutoff
                    <= self.parse_timestamp(post.get("published_at"))
                    <= now
                )
            ]

            periods[f"last_{days}_days"] = self.summarize_posts(
                selected
            )

        return periods

    def analyze_recent_performance(self, posts):
        """
        Compare mature posts from two consecutive 30-day windows.

        Posts younger than seven days are excluded from the comparison
        because their reach may still be accumulating.
        """

        now = datetime.now(timezone.utc)

        recent_cutoff = now - timedelta(days=30)
        previous_cutoff = now - timedelta(days=60)
        maturity_cutoff = now - timedelta(days=7)

        recent = []
        previous = []
        immature = []

        for post in posts:
            published = self.parse_timestamp(
                post.get("published_at")
            )

            if published is None or published > now:
                continue

            if published > maturity_cutoff:
                immature.append(post)
                continue

            if published >= recent_cutoff:
                recent.append(post)

            elif published >= previous_cutoff:
                previous.append(post)

        recent_summary = self.summarize_posts(recent)

        previous_summary = self.summarize_posts(previous)

        recent_avg = recent_summary["average_reach"]

        previous_avg = previous_summary["average_reach"]

        change = None

        if recent_avg is not None and previous_avg not in (None, 0):
            change = round(
                (recent_avg - previous_avg)
                / previous_avg * 100,
                2,
            )

        enough_data = (
            len(recent) >= 3
            and len(previous) >= 3
        )

        return {
            "recent_30_days": {
                "posts": len(recent),

                "posts_with_reach": recent_summary["posts_with_reach"],

                "average_reach": recent_avg,
            },

            "previous_30_days": {
                "posts": len(previous),

                "posts_with_reach": previous_summary["posts_with_reach"],

                "average_reach": previous_avg,
            },

            "immature_posts_excluded": len(immature),

            "reach_change_percentage": change,

            "interpretation": (
                "Insufficient mature post data for a reliable comparison."
                if not enough_data
                else (
                    "Comparison is based on mature posts from "
                    "equivalent 30-day windows."
                )
            ),
        }

    # ======================================
    # COMPLETE ANALYTICS
    # ======================================
    def analyze_recent_content_direction(self, posts, niche):
        """
        Analyze the creator's actual recent publishing direction.
        Recent performance takes priority over historical performance.
        """
        now = datetime.now(timezone.utc)
        # extract_topics returns both the classified topic groups and
        # posts that could not be classified. Only the first value is
        # needed for the topic breakdown below.
        topic_data, _unclassified_posts = self.extract_topics(posts, niche)
        windows = {}

        for days in (30, 60, 90):
            cutoff = now - timedelta(days=days)

            selected = [
                post for post in posts
                if (
                    self.parse_timestamp(post.get("published_at")) is not None
                    and cutoff <= self.parse_timestamp(post.get("published_at")) <= now
                )
            ]

            recent_topics = []

            for topic, topic_posts in topic_data.items():
                matching = [
                    post for post in topic_posts
                    if post in selected
                ]

                if not matching:
                    continue

                summary = self.summarize_posts(matching)

                recent_topics.append({
                    "topic": topic,
                    "posts_count": len(matching),
                    "average_reach": summary["average_reach"],
                    "engagement_rate": summary["engagement_rate_by_reach"],
                })

            recent_topics.sort(
                key=lambda item: (
                    item["average_reach"]
                    if item["average_reach"] is not None else -1
                ),
                reverse=True,
            )

            format_groups = defaultdict(list)

            for post in selected:
                media_type = self.normalize_media_type(
                    post.get("media_type")
                )
                format_groups[media_type].append(post)

            recent_formats = []

            for media_type, format_posts in format_groups.items():
                summary = self.summarize_posts(format_posts)

                recent_formats.append({
                    "format": media_type,
                    "posts_count": len(format_posts),
                    "average_reach": summary["average_reach"],
                    "engagement_rate": summary["engagement_rate_by_reach"],
                })

            recent_formats.sort(
                key=lambda item: (
                    item["average_reach"]
                    if item["average_reach"] is not None else -1
                ),
                reverse=True,
            )

            windows[f"last_{days}_days"] = {
                "posts_published": len(selected),
                "topics": recent_topics,
                "formats": recent_formats,
                "sample_strength": (
                    "strong" if len(selected) >= 10
                    else "moderate" if len(selected) >= 3
                    else "limited"
                ),
            }

        return windows
    
    def generate_analytics(self, profile, posts):
        if not posts:
            raise ValueError(
                "No synchronized Instagram posts found."
            )

        overall = self.summarize_posts(posts)

        topic_analysis = self.analyze_topics(
            posts,
            profile.get("niche") or "General"
        )

        return {
            "total_posts": len(posts),

            "total_reach": overall["total_reach"],

            "reach_for_posts_with_complete_interactions": overall[
                "reach_for_posts_with_complete_interactions"
            ],

            "total_interactions": overall[
                "total_interactions_for_complete_posts"
            ],

            "overall_engagement_rate": overall[
                "engagement_rate_by_reach"
            ],

            "engagement_rate_definition": (
                "Likes + comments + saves + shares divided by reach, "
                "using only posts with reach and all four interaction "
                "metrics available. Missing metrics are not treated as zero."
            ),

            "data_quality": {
                "posts_fetched": len(posts),

                "metric_coverage": self.metric_coverage(posts),

                "posts_used_for_engagement_rate": overall[
                    "posts_used_for_engagement_rate"
                ],

                "note": (
                    "Total reach includes all posts with available reach. "
                    "Total interactions and engagement rate use only posts "
                    "with reach and all four interaction metrics available. "
                    "Missing metrics are not treated as zero."
                ),
            },

            "top_topics": topic_analysis,

            "format_analysis": self.analyze_formats(posts),

            "all_time_top_posts": self.analyze_top_posts(
                posts,
                limit=10,
            ),

            "latest_posts": self.analyze_latest_posts(
                posts,
                limit=20,
            ),

            "period_performance": self.analyze_period_performance(
                posts
            ),

            "recent_performance": self.analyze_recent_performance(
                posts
            ),
            "recent_content_direction": self.analyze_recent_content_direction(
                posts,
                profile.get("niche") or "General",
            ),
        }
            # ======================================
    # AI RESPONSE PARSING
    # ======================================

    @staticmethod
    def _extract_json(text):
        """Extract JSON from the model response."""

        if not text:
            raise ValueError("AI returned an empty response.")

        cleaned = text.strip()

        cleaned = re.sub(
            r"^```(?:json)?\s*",
            "",
            cleaned,
            flags=re.IGNORECASE,
        )

        cleaned = re.sub(
            r"\s*```$",
            "",
            cleaned,
        )

        try:
            parsed = json.loads(cleaned)

            if not isinstance(parsed, dict):
                raise ValueError(
                    "AI response must be a JSON object."
                )

            return parsed

        except json.JSONDecodeError:
            pass

        start = cleaned.find("{")
        end = cleaned.rfind("}")

        if start == -1 or end == -1 or end <= start:
            raise ValueError("AI response does not contain valid JSON.")

        parsed = json.loads(cleaned[start:end + 1])

        if not isinstance(parsed, dict):
            raise ValueError(
                "AI response must be a JSON object."
            )

        return parsed

    # ======================================
    # EVIDENCE PREPARATION
    # ======================================

    def prepare_ai_evidence(self, analytics):
        """Prepare compact historical evidence for Groq."""

        evidence = {
            "account_summary": {
                "total_posts": analytics["total_posts"],
                "total_reach": analytics["total_reach"],
                "total_interactions": analytics["total_interactions"],
                "overall_engagement_rate": analytics[
                    "overall_engagement_rate"
                ],
            },

            "topic_performance": analytics["top_topics"],

            "format_performance": analytics["format_analysis"],

            "recent_performance": analytics["recent_performance"],

            # Recent account direction is the primary recommendation signal.
            "recent_content_direction": analytics.get(
                "recent_content_direction", {}
            ),

            # Keep historical winners separate as supporting context only.
            "historical_top_posts": [
                {
                    "post_id": post["post_id"],
                    "caption": post["caption"],
                    "media_type": post["media_type"],
                    "reach": post["reach"],
                    "interactions": post["interactions"],
                }
                for post in analytics["all_time_top_posts"][:5]
            ],
        }

        return evidence

    # ======================================
    # EVERGREEN CONTENT VALIDATION
    # ======================================

    @staticmethod
    def is_time_sensitive_idea(idea):
        """Reject genuinely time-bound ideas without false positives."""
        if not isinstance(idea, dict):
            return False

        searchable = " ".join(
            str(idea.get(key, "") or "")
            for key in (
                "topic",
                "content_idea",
                "hook",
                "reason",
                "why_publish_now",
                "supporting_evidence",
                "trend_context",
            )
        ).lower()

        # Do not reject ordinary words such as "may", "latest research",
        # or evergreen educational topics merely because they mention a month
        # or use a current-sounding adjective.
        patterns = [
            r"\b20\d{2}\b",
            r"\b(?:today|tonight|tomorrow|yesterday)\b",
            r"\b(?:this|next|last)\s+(?:week|month|year)\b",
            r"\b(?:upcoming|scheduled)\s+(?:event|launch|eclipse|show|mission)\b",
            r"\b(?:live|real[- ]time)\s+(?:coverage|updates|tracking)\b",
            r"\bbreaking\s+news\b",
            r"\b(?:launch|event|eclipse|meteor shower)\s+(?:tonight|tomorrow|today|this week)\b",
            r"\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?\b",
            r"\b(?:this|next|last)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\b",
        ]

        return any(re.search(pattern, searchable) for pattern in patterns)

    # ======================================
    # AI OUTPUT VALIDATION
    # ======================================

    @staticmethod
    def validate_ai_strategy(parsed):
        """Validate the top-level AI strategy structure."""

        if not isinstance(parsed, dict):
            raise ValueError(
                "AI strategy must be a JSON object."
            )

        required_fields = [
            "content_opportunities",
            "strategy_summary",
            "growth_recommendations",
            "next_post_recommendation",
            "alternative_ideas",
        ]

        for field in required_fields:
            if field not in parsed:
                raise ValueError(
                    f"AI response is missing required field: {field}"
                )

        opportunities = parsed["content_opportunities"]

        if not isinstance(opportunities, list):
            raise ValueError(
                "content_opportunities must be a list."
            )

        if not isinstance(parsed["strategy_summary"], str):
            raise ValueError(
                "strategy_summary must be text."
            )

        if not isinstance(parsed["growth_recommendations"], list):
            raise ValueError(
                "growth_recommendations must be a list."
            )

        valid_formats = {
            "REEL",
            "CAROUSEL",
        }

        if len(opportunities) != 3:
            raise ValueError(
                "content_opportunities must contain exactly three ideas: "
                "the primary recommendation and two alternatives."
            )

        next_post = parsed["next_post_recommendation"]
        if not isinstance(next_post, dict):
            raise ValueError("next_post_recommendation must be an object.")

        for field in (
            "topic", "content_idea", "hook", "recommended_format",
            "why_publish_now", "supporting_evidence", "trend_context",
        ):
            if not isinstance(next_post.get(field), str):
                raise ValueError(
                    f"next_post_recommendation.{field} must be text."
                )

        if not isinstance(next_post.get("storytelling_structure"), list):
            raise ValueError(
                "next_post_recommendation.storytelling_structure must be a list."
            )

        next_format = next_post["recommended_format"].upper().strip()
        next_post["recommended_format"] = (
            next_format if next_format in valid_formats else "CAROUSEL"
        )

        alternatives = parsed["alternative_ideas"]
        if not isinstance(alternatives, list) or len(alternatives) != 2:
            raise ValueError("alternative_ideas must contain exactly two ideas.")

        for index, alternative in enumerate(alternatives):
            if not isinstance(alternative, dict):
                raise ValueError(f"Alternative idea {index + 1} must be an object.")
            for field in ("topic", "content_idea", "recommended_format", "reason"):
                if not isinstance(alternative.get(field), str):
                    raise ValueError(
                        f"Alternative idea {index + 1}: {field} must be text."
                    )
            fmt = alternative["recommended_format"].upper().strip()
            alternative["recommended_format"] = (
                fmt if fmt in valid_formats else "CAROUSEL"
            )

        required_opportunity_fields = [
            "topic",
            "content_idea",
            "hook",
            "reason",
            "recommended_format",
            "brand_categories",
        ]

        for index, opportunity in enumerate(opportunities):
            if not isinstance(opportunity, dict):
                raise ValueError(
                    f"Opportunity {index + 1} must be an object."
                )

            for field in required_opportunity_fields:
                if field not in opportunity:
                    raise ValueError(
                        f"Opportunity {index + 1} is missing {field}."
                    )

            for field in (
                "topic",
                "content_idea",
                "hook",
                "reason",
                "recommended_format",
            ):
                if not isinstance(opportunity[field], str):
                    raise ValueError(
                        f"Opportunity {index + 1}: {field} must be text."
                    )

            if not isinstance(
                opportunity["brand_categories"],
                list
            ):
                raise ValueError(
                    f"Opportunity {index + 1}: brand_categories must be a list."
                )

            if not all(
                isinstance(category, str)
                for category in opportunity["brand_categories"]
            ):
                raise ValueError(
                    f"Opportunity {index + 1}: brand categories must contain text."
                )

            media_format = opportunity[
                "recommended_format"
            ].upper().strip()

            if media_format not in valid_formats:
                logger.warning(
                    "AI returned unsupported media format: %s",
                    media_format,
                )

                opportunity["recommended_format"] = "CAROUSEL"

            else:
                opportunity["recommended_format"] = media_format

        for index, recommendation in enumerate(
            parsed["growth_recommendations"]
        ):
            if not isinstance(recommendation, str):
                raise ValueError(
                    f"Growth recommendation {index + 1} must be text."
                )

        return parsed

    # ======================================
    # AI STRATEGY PROMPT
    # ======================================

    def build_strategy_prompt(
        self,
        profile,
        analytics,
        rejected_ideas=None,
    ):
        evidence = self.prepare_ai_evidence(analytics)

        rejected_ideas = rejected_ideas or []

        retry_instruction = ""

        if rejected_ideas:
            retry_instruction = (
                "\nIMPORTANT RETRY INSTRUCTION:\n"
                "The following ideas were rejected because they were "
                "time-sensitive or tied to specific dates/events:\n"
                f"{json.dumps(rejected_ideas, ensure_ascii=False)}\n"
                "Generate genuinely different evergreen replacements. "
                "Do not repeat or slightly reword the rejected ideas.\n"
            )

        return f"""
You are InsightForge, an evidence-driven Instagram content
intelligence strategist.

Your primary responsibility is to determine WHAT THIS CREATOR
SHOULD PUBLISH NEXT based on their actual recent content,
performance, niche and audience response.

CREATOR PROFILE:
{json.dumps({
    "username": profile.get("username"),
    "niche": profile.get("niche"),
    "followers_count": profile.get("followers_count"),
}, ensure_ascii=False)}

ACCOUNT ANALYTICS AND PERFORMANCE EVIDENCE:
{json.dumps(evidence, ensure_ascii=False)}

========================================
CORE STRATEGY: RECENT PERFORMANCE FIRST
========================================

1. PRIORITIZE RECENT CONTENT.

Use the following priority:
- Last 30 days: Current account momentum.
- Last 60 days: Recent content direction.
- Last 90 days: Broader recent performance.
- Older historical posts: Supporting evidence only.

2. ANALYSE WHAT THE CREATOR ACTUALLY POSTS.

Identify:
- Topics published recently.
- Topics receiving the strongest recent reach.
- Topics receiving meaningful engagement.
- Formats performing well recently.
- Changes in the creator's publishing direction.

3. DO NOT FORCE TOPICS.

The creator's niche is not a list of topics they must publish.

For example, do not recommend Artificial Intelligence or
Technology simply because those categories appear in the
topic classification system.

Only recommend them when actual content evidence or a
clearly explained opportunity supports the recommendation.

4. HISTORICAL SUCCESS IS NOT CURRENT MOMENTUM.

A post that performed exceptionally well a year ago does not
automatically justify recommending the same topic today.

Use historical winners to understand the creator's identity
and proven content strengths, not to blindly repeat old ideas.

5. IDENTIFY REAL OPPORTUNITIES.

Look for:
- Recently successful topics worth exploring further.
- Topics receiving promising engagement despite limited reach.
- Underexplored topics connected to the creator's actual niche.
- New storytelling angles based on existing content.
- Content opportunities that naturally connect with the
  creator's established audience.

6. TREND ACCURACY.

No external trend-search data has been supplied.

You may identify emerging patterns in the creator's own
recent publishing and performance data.

Never claim that something is currently trending externally
without verified evidence.

7. SAMPLE SIZE MATTERS.

Do not draw strong conclusions from one or two posts.

If recent publishing activity is limited, explicitly mention
that recommendations have limited supporting evidence.

8. FORMAT ANALYSIS.

Evaluate REEL, VIDEO, CAROUSEL and IMAGE using the supplied data.

Do not claim a format is superior unless the evidence supports it.

9. METRICS.

Never invent reach, engagement, follower or performance numbers.

Engagement rate means observed interactions divided by reach.
It is not follower engagement rate.

Missing metrics are unavailable, not zero.

10. CLASSIFICATION COVERAGE.

Topic classification may not cover every post.
Account for classified and unclassified posts when interpreting
topic performance.

11. COMMERCIAL RELEVANCE.

Suggest brand categories only when the specific content idea
has genuine commercial potential.

Examples:
- A superhero science explainer could suit superhero merchandise,
  collectibles, toys and related products.
- An astronomy explainer could suit telescopes, educational
  products, books and astronomy merchandise.

Do not force generic technology brands into unrelated ideas.

Never invent brand names or claim confirmed partnerships.

========================================
CONTENT RECOMMENDATION REQUIREMENTS
========================================

Generate ONE PRIMARY NEXT-POST RECOMMENDATION.

It must include:
- A specific topic.
- A compelling content concept.
- An opening hook.
- The recommended format.
- Why this is a good idea to publish now.
- Evidence supporting the recommendation.
- A practical storytelling structure.
- Relevant trend context based only on supplied evidence.

Then generate TWO alternative content ideas.

The primary recommendation must be clearly stronger
than the alternatives based on available evidence.

Avoid generic ideas that could apply to any creator.

Do not guarantee reach, virality or growth.

========================================
RETURN VALID JSON ONLY
========================================

Use this exact structure:

{{
    "strategy_summary": "Evidence-based account strategy summary",

    "next_post_recommendation": {{
        "topic": "Specific topic",
        "content_idea": "Detailed content concept",
        "hook": "Compelling opening hook",
        "recommended_format": "REEL or CAROUSEL",
        "why_publish_now": "Why this idea is appropriate now",
        "supporting_evidence": "Evidence from supplied analytics",
        "trend_context": "Recent account-level pattern or explain that evidence is limited",
        "storytelling_structure": [
            "Opening",
            "Main explanation",
            "Conclusion"
        ]
    }},

    "alternative_ideas": [
        {{
            "topic": "Alternative topic",
            "content_idea": "Specific content concept",
            "recommended_format": "REEL or CAROUSEL",
            "reason": "Why this is a suitable alternative"
        }},
        {{
            "topic": "Alternative topic",
            "content_idea": "Specific content concept",
            "recommended_format": "REEL or CAROUSEL",
            "reason": "Why this is a suitable alternative"
        }}
    ],

    "content_opportunities": [
        {{
            "topic": "Topic name",
            "content_idea": "Specific content concept",
            "hook": "Opening hook",
            "reason": "Why this idea fits the creator",
            "recommended_format": "CAROUSEL",
            "brand_categories": [
                "Relevant commercial category"
            ]
        }}
    ],

    "growth_recommendations": [
        "Practical evidence-based recommendation"
    ]
}}

IMPORTANT:

- The next_post_recommendation must contain exactly ONE idea.
- alternative_ideas must contain exactly TWO ideas.
- content_opportunities must contain these three ideas:
  the primary recommendation followed by the two alternatives.
- Do not introduce unrelated topics to fill the response.
- Do not repeat ideas with slightly different wording.
- Be specific, practical and evidence-driven.

{retry_instruction}

Return ONLY valid JSON.
"""

    # ======================================
    # GROQ REQUEST
    # ======================================

    def request_ai_strategy(
        self,
        prompt,
        max_tokens=7000,
    ):
        completion = self.client.chat.completions.create(
            model=GROQ_MODEL,

            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a precise content intelligence "
                        "analyst. Return valid JSON only. "
                        "Never fabricate metrics."
                    ),
                },
                {
                    "role": "user",
                    "content": prompt,
                },
            ],

            temperature=0.3,

            max_tokens=max_tokens,

            response_format={
                "type": "json_object"
            },
        )

        choice = completion.choices[0]

        finish_reason = getattr(
            choice,
            "finish_reason",
            None
        )

        if finish_reason == "length":
            raise ValueError(
                "AI response was truncated because it reached "
                "the maximum token limit."
            )

        content = choice.message.content

        return self._extract_json(content)

    # ======================================
    # FINAL AI STRATEGY GENERATION
    # ======================================

    def generate_ai_strategy(
        self,
        profile,
        analytics,
    ):
        rejected_ideas = []

        for attempt in range(3):
            prompt = self.build_strategy_prompt(
                profile,
                analytics,
                rejected_ideas=rejected_ideas,
            )

            parsed = self.request_ai_strategy(prompt)

            parsed = self.validate_ai_strategy(parsed)

            opportunities = parsed["content_opportunities"]

            accepted = []

            rejected_ideas = []

            for opportunity in opportunities:
                if self.is_time_sensitive_idea(opportunity):
                    rejected_ideas.append({
                        "topic": opportunity["topic"],
                        "content_idea": opportunity["content_idea"],
                    })

                    continue

                opportunity["id"] = str(uuid.uuid4())

                accepted.append(opportunity)

            parsed["content_opportunities"] = accepted

            if len(accepted) >= 3:
                break

            if attempt < 2:
                logger.warning(
                    "Only %s evergreen ideas accepted. Retrying with rejected ideas.",
                    len(accepted),
                )

                continue

        if len(parsed["content_opportunities"]) < 3:
            raise ValueError(
                "AI could not generate three valid evergreen content opportunities after three attempts. "
                "Please retry strategy generation."
            )

        # Apply the evergreen filter to the primary and alternative ideas too.
        primary = parsed.get("next_post_recommendation", {})
        if self.is_time_sensitive_idea(primary):
            raise ValueError(
                "The primary next-post recommendation was time-sensitive. "
                "Please retry strategy generation."
            )

        safe_alternatives = []
        for alternative in parsed.get("alternative_ideas", []):
            if self.is_time_sensitive_idea(alternative):
                raise ValueError(
                    "An alternative recommendation was time-sensitive. "
                    "Please retry strategy generation."
                )
            safe_alternatives.append(alternative)
        parsed["alternative_ideas"] = safe_alternatives

        parsed["validation"] = {
            "evergreen_filter_applied": True,

            "rejected_time_sensitive_ideas": len(
                rejected_ideas
            ),

            "accepted_opportunities": len(
                parsed["content_opportunities"]
            ),

            "primary_recommendation_validated": True,
            "alternative_ideas_validated": len(
                parsed.get("alternative_ideas", [])
            ) == 2,
        }

        return parsed
        # ======================================
    # FINAL CONTENT INTELLIGENCE SERVICE
    # ======================================

    def generate_content_intelligence(self, creator_id):
        """
        Main entry point.

        Fetches creator profile and Instagram posts,
        calculates analytics, generates AI strategy,
        and returns the complete response.
        """

        try:
            # ----------------------------------
            # 1. Fetch creator profile
            # ----------------------------------

            profile = self.get_creator_profile(creator_id)

            if not profile:
                return {
                    "success": False,
                    "error": "Creator profile not found.",
                    "creator_id": str(creator_id),
                }

            # ----------------------------------
            # 2. Fetch historical posts
            # ----------------------------------

            posts = self.get_creator_posts(creator_id)

            if not posts:
                return {
                    "success": False,
                    "error": "No Instagram posts found for this creator.",
                    "creator": profile.get("username"),
                    "creator_id": str(creator_id),
                }

            # ----------------------------------
            # 3. Calculate creator analytics
            # ----------------------------------

            analytics = self.generate_analytics(
                profile,
                posts,
            )

            if not isinstance(analytics, dict):
                raise ValueError(
                    "Analytics generation returned an invalid result."
                )

            # Maintain compatibility with the AI evidence
            # preparation method from Part 3.

            analytics.setdefault(
                "overall_engagement_rate",
                analytics.get("engagement_rate", 0),
            )

            # ----------------------------------
            # 4. Generate AI content strategy
            # ----------------------------------

            ai_strategy = self.generate_ai_strategy(
                profile,
                analytics,
            )

            # ----------------------------------
            # 5. Prepare final response
            # ----------------------------------

            return {
                "success": True,

                "creator": {
                    "id": str(creator_id),
                    "username": profile.get("username"),
                    "niche": profile.get("niche"),
                    "followers_count": profile.get(
                        "followers_count"
                    ),
                },

                "source": "instagram_graph_api",

                "ai_provider": "Groq",

                "model": GROQ_MODEL,

                "analytics": analytics,

                "ai_strategy": ai_strategy,

                "generated_at": datetime.now(
                    timezone.utc
                ).isoformat(),

                "data_quality_notice": (
                    "Analytics are calculated from the Instagram "
                    "post metrics available in the database. "
                    "Missing metrics are not treated as zero. "
                    "Engagement calculations use posts with "
                    "complete interaction and reach data."
                ),
            }

        except Exception as exc:
            logger.exception(
                "Content intelligence generation failed for creator %s",
                creator_id,
            )

            return {
                "success": False,

                "creator_id": str(creator_id),

                "error": str(exc),

                "message": (
                    "Unable to generate content intelligence. "
                    "Check the backend logs for details."
                ),
            }