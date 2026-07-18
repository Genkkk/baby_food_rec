import enum


class AllergenType(str, enum.Enum):
    confirmed = "confirmed"   # 已明确过敏
    avoidance = "avoidance"   # 忌口(预防性)


class PreferenceSentiment(str, enum.Enum):
    like = "like"
    dislike = "dislike"


class TriedStatus(str, enum.Enum):
    observing_3d = "observing_3d"  # 观察期
    cleared = "cleared"            # 已适应
    had_reaction = "had_reaction"  # 有反应


class Texture(str, enum.Enum):
    puree = "puree"    # 泥
    mash = "mash"      # 糊
    coarse = "coarse"  # 粗颗粒
    chunk = "chunk"    # 小块


class MealType(str, enum.Enum):
    breakfast = "breakfast"
    lunch = "lunch"
    dinner = "dinner"
    snack = "snack"


class ChokingHazardLevel(str, enum.Enum):
    none = "none"
    needs_processing = "needs_processing"  # 需磨碎/切碎
    forbidden = "forbidden"


class FeedbackStatus(str, enum.Enum):
    ate = "ate"
    partially = "partially"
    refused = "refused"


class FeedbackRating(str, enum.Enum):
    love = "love"
    ok = "ok"
    dislike = "dislike"


class PreferenceTargetType(str, enum.Enum):
    recipe = "recipe"
    ingredient = "ingredient"


class MembershipTier(str, enum.Enum):
    free = "free"
    vip = "vip"


class OrderStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    cancelled = "cancelled"
    refunded = "refunded"
