export const authorizeRole = (allowedRoles = []) => (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Not authenticated" });

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden: insufficient role" });
    }

    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const authorizeSelfOrRole = (allowedRoles = []) => (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Not authenticated" });

    const isSelf = req.user._id.toString() === req.params.id;
    const hasRole = allowedRoles.includes(req.user.role);

    if (!isSelf && !hasRole) {
      return res.status(403).json({ message: "Forbidden" });
    }

    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};