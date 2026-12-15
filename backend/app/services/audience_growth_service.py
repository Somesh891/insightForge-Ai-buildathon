import asyncio
import logging
from datetime import datetime, timezone

from app.core.supabase import supabase
from app.services.instagram_service import InstagramService


logger = logging.getLogger(__name__)

CREATOR_ID = "3ca873c3-9b57-4d16-917f-ae963a7bd6d0"
COLLECTION_INTERVAL = 30 * 60  # 30 minutes


def collect_follower_snapshot():
    """
    Fetch the current Instagram follower count
    and save a timestamped snapshot.
    """

    instagram = None

    try:
        instagram = InstagramService()

        profile = instagram.get_account_profile()
        followers = profile.get("followers_count")

        if followers is None:
            raise ValueError(
                "Instagram did not return follower count."
            )

        snapshot = {
            "creator_id": CREATOR_ID,
            "follower_count": int(followers),
            "recorded_at": datetime.now(
                timezone.utc
            ).isoformat(),
        }

        supabase.table("follower_snapshots").insert(
            snapshot
        ).execute()

        logger.info(
            "Follower snapshot saved: %s followers",
            followers
        )

        return snapshot

    except Exception:
        logger.exception(
            "Follower snapshot collection failed."
        )
        return None

    finally:
        if instagram is not None:
            try:
                instagram.close()
            except Exception:
                logger.exception(
                    "Failed to close Instagram service."
                )


async def audience_growth_collector():
    """
    Collect follower snapshots every 30 minutes
    while the FastAPI application is running.
    """

    logger.info(
        "Audience Growth collector started. "
        "Interval: 30 minutes."
    )

    while True:
        try:
            await asyncio.to_thread(
                collect_follower_snapshot
            )

        except Exception:
            logger.exception(
                "Unexpected error in Audience Growth collector."
            )

        await asyncio.sleep(COLLECTION_INTERVAL)