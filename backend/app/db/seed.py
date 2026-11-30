import asyncio

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.enums import UserRole
from app.models.exercise import Exercise
from app.models.gym import Gym
from app.models.user import User

STARTER_EXERCISES = [
    {
        "name": "Barbell Back Squat",
        "muscle_group": "Legs",
        "equipment": "Barbell",
        "instructions": "Keep chest up, brace core, descend until thighs are parallel.",
    },
    {
        "name": "Barbell Bench Press",
        "muscle_group": "Chest",
        "equipment": "Barbell",
        "instructions": "Retract shoulder blades, lower bar to mid-chest, press explosively.",
    },
    {
        "name": "Conventional Deadlift",
        "muscle_group": "Back",
        "equipment": "Barbell",
        "instructions": "Hinge at the hips, keep bar close to shins, drive through the floor.",
    },
    {
        "name": "Pull-Up",
        "muscle_group": "Back",
        "equipment": "Bodyweight",
        "instructions": "Full dead hang at the bottom, pull chin over the bar.",
    },
    {
        "name": "Overhead Press",
        "muscle_group": "Shoulders",
        "equipment": "Barbell",
        "instructions": "Squeeze glutes and core, press bar straight overhead.",
    },
]


async def seed_database() -> None:
    async with AsyncSessionLocal() as db:
        # 1. Create or fetch the default Gym
        result = await db.execute(select(Gym).where(Gym.name == "220 Fitness"))
        gym = result.scalar_one_or_none()
        if not gym:
            gym = Gym(name="220 Fitness")
            db.add(gym)
            await db.flush()  # Assigns gym.id without committing yet
            print(f"Created Gym: {gym.name}")
        else:
            print(f"Gym already exists: {gym.name}")

        # 2. Create or fetch the Coach account
        coach_email = "coach@gym.com"
        result = await db.execute(select(User).where(User.email == coach_email))
        coach = result.scalar_one_or_none()
        if not coach:
            coach = User(
                gym_id=gym.id,
                email=coach_email,
                password_hash=hash_password("coach1234"),
                full_name="Head Coach",
                role=UserRole.COACH,
            )
            db.add(coach)
            await db.flush()
            print(f"Created Coach: {coach.email} (password: coach1234)")
        else:
            print(f"Coach already exists: {coach.email}")

        # 3. Create or fetch a test Athlete assigned to that Coach
        athlete_email = "athlete@gym.com"
        result = await db.execute(select(User).where(User.email == athlete_email))
        athlete = result.scalar_one_or_none()
        if not athlete:
            athlete = User(
                gym_id=gym.id,
                coach_id=coach.id,
                email=athlete_email,
                password_hash=hash_password("athlete1234"),
                full_name="Test Athlete",
                role=UserRole.ATHLETE,
            )
            db.add(athlete)
            print(f"Created Athlete: {athlete.email} (password: athlete1234)")
        else:
            print(f"Athlete already exists: {athlete.email}")

        # 4. Seed starter exercises
        created_count = 0
        for ex_data in STARTER_EXERCISES:
            result = await db.execute(
                select(Exercise).where(
                    Exercise.gym_id == gym.id,
                    Exercise.name == ex_data["name"],
                )
            )
            if not result.scalar_one_or_none():
                db.add(Exercise(gym_id=gym.id, **ex_data))
                created_count += 1

        await db.commit()
        print(f"Seed complete. Added {created_count} new exercises.")


if __name__ == "__main__":
    asyncio.run(seed_database())