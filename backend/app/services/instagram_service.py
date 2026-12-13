import os
from pathlib import Path

import httpx
from dotenv import load_dotenv


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

GRAPH_API_VERSION = os.getenv("GRAPH_API_VERSION", "v27.0")
IG_ACCESS_TOKEN = os.getenv("IG_ACCESS_TOKEN")
IG_USER_ID = os.getenv("IG_USER_ID")

BASE_URL = f"https://graph.facebook.com/{GRAPH_API_VERSION}"


# ==========================================
# CUSTOM EXCEPTION
# ==========================================

class InstagramAPIError(Exception):
    """Custom exception for Instagram API errors."""
    pass


# ==========================================
# INSTAGRAM SERVICE
# ==========================================

class InstagramService:

    def __init__(self):

        if not IG_ACCESS_TOKEN:
            raise InstagramAPIError(
                "Instagram access token is missing."
            )

        if not IG_USER_ID:
            raise InstagramAPIError(
                "Instagram user ID is missing."
            )

        self.client = httpx.Client(
            base_url=BASE_URL,
            headers={
                "Authorization": f"Bearer {IG_ACCESS_TOKEN}"
            },
            timeout=30.0
        )

    # ======================================
    # PRIVATE GET REQUEST
    # ======================================

    def _get(self, endpoint: str, params: dict = None):

        try:
            response = self.client.get(
                endpoint,
                params=params or {}
            )

            try:
                data = response.json()

            except ValueError:
                raise InstagramAPIError(
                    "Instagram API returned an invalid response."
                )

            if response.is_error:
                error = data.get("error", {})

                raise InstagramAPIError(
                    error.get(
                        "message",
                        "Instagram API request failed."
                    )
                )

            return data

        except httpx.RequestError as error:
            raise InstagramAPIError(
                f"Instagram connection failed: {error}"
            ) from error

    # ======================================
    # GET INSTAGRAM ACCOUNT PROFILE
    # ======================================

    def get_account_profile(self):

        return self._get(
            f"/{IG_USER_ID}",
            {
                "fields": (
                    "id,username,name,biography,"
                    "followers_count,media_count"
                )
            }
        )

    # ======================================
    # GET INSTAGRAM MEDIA - SINGLE PAGE
    # ======================================

    def get_media_list(self, limit: int = 100):

        return self._get(
            f"/{IG_USER_ID}/media",
            {
                "fields": (
                    "id,caption,media_type,"
                    "media_product_type,permalink,timestamp,"
                    "like_count,comments_count"
                ),
                "limit": min(limit, 100)
            }
        )

    # ======================================
    # GET ALL INSTAGRAM MEDIA - PAGINATION
    # ======================================

    def get_all_media(self, page_limit: int = 100):

        all_media = []
        after_cursor = None
        seen_cursors = set()
        page_count = 0

        while True:

            params = {
                "fields": (
                    "id,caption,media_type,"
                    "media_product_type,permalink,timestamp,"
                    "like_count,comments_count"
                ),
                "limit": min(page_limit, 100)
            }

            if after_cursor:
                params["after"] = after_cursor

            response = self._get(
                f"/{IG_USER_ID}/media",
                params
            )

            page_data = response.get("data", [])
            all_media.extend(page_data)

            page_count += 1

            print(
                f"[INFO] Retrieved page {page_count}: "
                f"{len(page_data)} posts"
            )

            paging = response.get("paging", {})
            cursors = paging.get("cursors", {})

            next_cursor = cursors.get("after")

            if not paging.get("next") or not next_cursor:
                break

            if next_cursor in seen_cursors:
                print(
                    "[WARNING] Repeated pagination cursor detected."
                )
                break

            seen_cursors.add(next_cursor)
            after_cursor = next_cursor

        print(f"[SUCCESS] Total pages fetched: {page_count}")
        print(f"[SUCCESS] Total posts retrieved: {len(all_media)}")

        return all_media

    # ======================================
    # GET INDIVIDUAL POST INSIGHTS
    # ======================================

    def get_media_insights(self, media_id: str):

        return self._get(
            f"/{media_id}/insights",
            {
                "metric": "reach,saved,shares"
            }
        )

    # ======================================
    # CLOSE HTTP CLIENT
    # ======================================

    def close(self):

        self.client.close()