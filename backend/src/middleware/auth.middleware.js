// import { getAuth } from "@clerk/express";
// import User from "../models/user.model.js";

// export async function protectRoute(req, res, next) {    
//     try {
//         const { userId } = getAuth(req);

//         if (!userId) {
//             res.status(401).json({message: "Unauthorized" });
//             return;
//         }

//         const user = await User.findOne({clerkId: userId});

//         if(!user) {
//             res.status(404).json({message: "User profile is not synced yet"});
//             return;
//         }

//         req.user = user

//         next();

//     } catch (error){
//         console.error("Error in protectRoute middleware:" , error.message);
//         res.status(500).json({message: "Internal server error"});
//     }
// }

//modified code 

import { getAuth, clerkClient } from "@clerk/express";
import User from "../models/user.model.js";

export async function protectRoute(req, res, next) {
    try {
        const { userId } = getAuth(req);

        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        let user = await User.findOne({ clerkId: userId });

        // Auto-create the user in MongoDB if not synced yet
        if (!user) {
            const clerkUser = await clerkClient.users.getUser(userId);

            const email = clerkUser.emailAddresses?.[0]?.emailAddress || "";
            const fullName = `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() 
                || clerkUser.username 
                || email.split("@")[0];

            user = await User.create({
                clerkId: userId,
                email: email,
                fullName: fullName, // Change to 'name' or 'username' if your user.model.js uses a different field
                profilePic: clerkUser.imageUrl || "", // Change if your schema uses 'avatar' or 'image'
            });
        }

        req.user = user;
        next();

    } catch (error) {
        console.error("Error in protectRoute middleware:", error);
        res.status(500).json({ message: "Internal server error" });
    }
}
