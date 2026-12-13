from datetime import datetime, timezone

from app.core.supabase import supabase
from app.services.instagram_service import (
    InstagramService,
)


class InstagramCollector:

    def __init__(self, creator_id: str):
        self.creator_id = creator_id
        self.instagram = InstagramService()

        self.stats = {
            "posts_processed": 0,
            "posts_inserted": 0,
            "posts_updated": 0,
            "failed_posts": 0,
            "follower_snapshot_saved": False,
        }

    # ==========================================
    # SYNC INSTAGRAM PROFILE
    # ==========================================

    def sync_profile(self):

        profile = self.instagram.get_account_profile()

        followers = profile.get("followers_count")

        creator_data = {
            "username": profile.get("username"),
            "full_name": profile.get("name"),
            "bio": profile.get("biography"),
            "followers_count": followers,
        }

        supabase.table("creator_profiles").update(
            creator_data
        ).eq(
            "id", self.creator_id
        ).execute()

        if followers is not None:

            supabase.table("follower_snapshots").insert({
                "creator_id": self.creator_id,
                "follower_count": followers,
                "recorded_at": datetime.now(
                    timezone.utc
                ).isoformat(),
            }).execute()

            self.stats["follower_snapshot_saved"] = True

        return profile

    # ==========================================
    # PARSE POST INSIGHTS
    # ==========================================

    @staticmethod
    def parse_insights(response):

        metrics = {}

        for item in response.get("data", []):

            name = item.get("name")
            values = item.get("values", [])

            if not values:
                continue

            value = values[0].get("value")

            if name == "reach":
                metrics["reach"] = value

            elif name == "saved":
                metrics["saves"] = value

            elif name == "shares":
                metrics["shares"] = value

        return metrics

    # ==========================================
    # SAVE POST TO SUPABASE
    # ==========================================

    def save_post(self, post, insights):

        media_id = post.get("id")

        post_data = {
            "creator_id": self.creator_id,
            "instagram_media_id": media_id,
            "caption": post.get("caption"),
            "media_type": post.get("media_type"),
            "published_at": post.get("timestamp"),
            "likes": post.get("like_count"),
            "comments": post.get("comments_count"),
        }

        # Only update insights that were successfully retrieved.
        for metric in ["reach", "saves", "shares"]:
            if metric in insights:
                post_data[metric] = insights[metric]

        existing = (
            supabase.table("posts")
            .select("id")
            .eq("creator_id", self.creator_id)
            .eq("instagram_media_id", media_id)
            .limit(1)
            .execute()
        )

        if existing.data:

            (
                supabase.table("posts")
                .update(post_data)
                .eq("id", existing.data[0]["id"])
                .execute()
            )

            self.stats["posts_updated"] += 1

        else:

            supabase.table("posts").insert(
                post_data
            ).execute()

            self.stats["posts_inserted"] += 1

    # ==========================================
    # SYNC ALL INSTAGRAM POSTS
    # ==========================================

    def sync_posts(self):

        print("[INFO] Retrieving all Instagram posts...")

        posts = self.instagram.get_all_media(
            page_limit=100
        )

        print(
            f"[SUCCESS] Retrieved {len(posts)} posts from Instagram."
        )

        for index, post in enumerate(posts, start=1):

            self.stats["posts_processed"] += 1

            media_id = post.get("id")

            try:

                insights_response = (
                    self.instagram.get_media_insights(
                        media_id
                    )
                )

                insights = self.parse_insights(
                    insights_response
                )

                self.save_post(post, insights)

                print(
                    f"[{index}/{len(posts)}] "
                    f"[SUCCESS] Synchronized: {media_id}"
                )

            except Exception as error:

                self.stats["failed_posts"] += 1

                print(
                    f"[{index}/{len(posts)}] "
                    f"[ERROR] Post {media_id}: {error}"
                )

    # ==========================================
    # RUN COMPLETE COLLECTION
    # ==========================================

    def run(self):

        print("\n===================================")
        print("     INSIGHTFORGE DATA COLLECTOR")
        print("===================================\n")

        try:

            print("[INFO] Fetching Instagram profile...")

            profile = self.sync_profile()

            print(
                f"[SUCCESS] Account: "
                f"@{profile.get('username')}"
            )

            print(
                f"[SUCCESS] Followers: "
                f"{profile.get('followers_count')}"
            )

            print("\n[INFO] Synchronizing Instagram posts...")

            self.sync_posts()

            print("\n===================================")
            print("        COLLECTION SUMMARY")
            print("===================================\n")

            for key, value in self.stats.items():
                print(f"{key}: {value}")

            print("\nDatabase: Supabase")
            print("Collection completed.")

            return self.stats

        finally:

            self.instagram.close()


# ==========================================
# EXECUTION
# ==========================================

if __name__ == "__main__":

    CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0"

    collector = InstagramCollector(CREATOR_ID)

    collector.run()