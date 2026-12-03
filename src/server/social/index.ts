import { getDb } from "@/server/db";
import { CommentsDao, newCommentsDao } from "./dao/comments";
import { NewsletterDao, newNewsletterDao } from "./dao/newsletter";
import { OnboardingDao, newOnboardingDao } from "./dao/onboarding";
import { OrdersDao, newOrdersDao } from "./dao/orders";
import { PostsDao, newPostsDao } from "./dao/posts";
import { ProfilesDao, newProfilesDao } from "./dao/profiles";
import { TipsDao, newTipsDao } from "./dao/tips";

export interface SocialDaos {
  orders: OrdersDao;
  posts: PostsDao;
  comments: CommentsDao;
  tips: TipsDao;
  newsletter: NewsletterDao;
  onboarding: OnboardingDao;
  profiles: ProfilesDao;
}

// The single wiring point for the social tables. Null when no database is configured.
export function socialDaos(): SocialDaos | null {
  const db = getDb();
  if (!db) return null;

  return {
    orders: newOrdersDao(db),
    posts: newPostsDao(db),
    comments: newCommentsDao(db),
    tips: newTipsDao(db),
    newsletter: newNewsletterDao(db),
    onboarding: newOnboardingDao(db),
    profiles: newProfilesDao(db),
  };
}
