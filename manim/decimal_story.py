from manim import *

config.pixel_width = 1920
config.pixel_height = 1080
config.frame_rate = 60
config.background_color = "#060A11"

GOLD = "#FFC83D"
CYAN = "#63E8FF"
GREEN = "#76F0B1"


class DecimalStory(Scene):
    """Wordless place-value picture: ten loose units become one ten-rod."""

    def construct(self):
        floor = Line(LEFT * 6.9, RIGHT * 6.9, color="#344756", stroke_width=4).shift(DOWN * 2.7)
        self.play(Create(floor), run_time=0.4)
        units = VGroup(*[
            Circle(radius=0.22, stroke_color=GOLD if i % 2 == 0 else CYAN,
                   stroke_width=5, fill_color=GOLD if i % 2 == 0 else CYAN,
                   fill_opacity=0.9)
            for i in range(10)
        ])
        units.arrange_in_grid(rows=2, cols=5, buff=0.36).shift(UP * 0.4)
        self.play(LaggedStart(*[GrowFromCenter(c) for c in units], lag_ratio=0.11), run_time=1.7)
        frame = RoundedRectangle(width=5.1, height=2.0, corner_radius=0.22,
                                 stroke_color=GREEN, stroke_width=5, fill_opacity=0).move_to(units)
        self.play(Create(frame), run_time=0.5)
        self.play(units.animate.arrange(DOWN, buff=0.025).scale(0.64).move_to(ORIGIN),
                  run_time=0.9, rate_func=smooth)
        ten_rod = RoundedRectangle(width=0.58, height=2.22, corner_radius=0.12,
                                   stroke_color=GOLD, stroke_width=5,
                                   fill_color=GOLD, fill_opacity=0.16).move_to(ORIGIN)
        self.play(Transform(units, ten_rod), run_time=0.9, rate_func=smooth)
        glow = Circle(radius=1.35, stroke_color=GREEN, stroke_width=7).move_to(ten_rod)
        self.play(Create(glow), run_time=0.4)
        self.play(glow.animate.scale(1.42).set_opacity(0), run_time=0.55)
        self.wait(0.45)
