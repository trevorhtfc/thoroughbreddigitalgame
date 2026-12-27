# the figure's left is +x; it faces +z; y is up
UP = dict
STAND = {"upperleg01.L": (-0.01, -1, 0.02), "lowerleg01.L": (0.0, -1, -0.05), "upperleg01.R": (-0.07, -1, 0.10), "lowerleg01.R": (-0.05, -1, -0.10), "foot.L": (0.10, -0.48, 0.9), "foot.R": (-0.30, -0.48, 0.9)}
SIT = {"upperleg01.L": (0.05, -0.08, 1), "lowerleg01.L": (0.02, -1, 0.10), "upperleg01.R": (-0.05, -0.08, 1), "lowerleg01.R": (-0.02, -1, -0.05), "foot.L": (0.12, -0.48, 0.9), "foot.R": (-0.12, -0.48, 0.9)}
def arms(L, R): return {**{k + ".L": v for k, v in A[L].items()}, **{k + ".R": (-v[0], v[1], v[2]) for k, v in A[R].items()}}
A = {"down": {"upperarm01": (0.17, -1, -0.06), "lowerarm01": (0.08, -1, 0.20), "wrist": (0.02, -1, 0.18)},
     "back": {"upperarm01": (0.26, -1, -0.28), "lowerarm01": (-0.55, -0.75, -0.42), "wrist": (-0.9, -0.3, -0.2)},
     "card": {"upperarm01": (0.16, -1, 0.10), "lowerarm01": (-0.30, 0.22, 1), "wrist": (-0.25, 0.35, 1)},
     "hip": {"upperarm01": (0.62, -0.85, -0.25), "lowerarm01": (-0.72, -0.62, 0.42), "wrist": (-0.8, -0.5, 0.2)},
     "clap": {"upperarm01": (0.26, -1, 0.30), "lowerarm01": (-0.62, 0.42, 1), "wrist": (-0.35, 0.65, 0.8)},
     "binos": {"upperarm01": (0.62, -0.45, 0.80), "lowerarm01": (-0.72, 0.92, 0.30), "wrist": (-0.7, 0.7, 0.1)},
     "bag": {"upperarm01": (0.14, -1, 0.02), "lowerarm01": (-0.10, -0.20, 1), "wrist": (-0.1, -0.35, 1)},
     "clasp": {"upperarm01": (0.24, -1, 0.10), "lowerarm01": (-0.62, -0.80, 0.55), "wrist": (-0.8, -0.6, 0.3)},
     "lap": {"upperarm01": (0.20, -1, 0.22), "lowerarm01": (-0.42, -0.42, 1), "wrist": (-0.5, -0.35, 0.8)},
     "wave": {"upperarm01": (0.55, 0.75, 0.35), "lowerarm01": (0.05, 1, 0.22), "wrist": (0.1, 1, 0.1)}}
