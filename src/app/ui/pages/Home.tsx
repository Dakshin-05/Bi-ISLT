"use client"

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadVideo, textToSign } from "./api";

interface TranslationResult {
  text: string;
}

interface PoseResult {
  status: string;
  glosses?: string;
  pose_data?: {
    pose: number[][][];
    lhand: number[][][];
    rhand: number[][][];
    face: number[][][];
    poseWorld: number[][][];
  };
}

export default function Home() {
  const router = useRouter();
  const [video, setVideo] = useState<File | null>(null);
  const [englishText, setEnglishText] = useState<string>("");
  const [inputText, setInputText] = useState<string>("");
  const [animationUrl, setAnimationUrl] = useState<string>("");
  const [showModal, setShowModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const handleVideoUpload = async () => {
    if (!video) return alert("Select a video!");

    setLoading(true);
    try {
      const result: TranslationResult = await uploadVideo(video);
      setEnglishText(result.text);
      console.log("Translation result:", result);
    } catch (error) {
      console.error("Error during translation:", error);
      alert("Error translating video. Please check the console.");
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = async (mode = "model") => {
    if (!inputText) return alert("Enter text!");
    console.log(mode);

    try {
      setLoading(true);
      const result: PoseResult = await textToSign(inputText, mode);
      
      // Console log the pose JSON data
      // console.log("=== Pose Data JSON ===");
      // console.log(JSON.stringify(result, null, 2));
      console.log("=== Pose Data Object ===");
      console.log(result);
      
      if (result.status === "success" && result.pose_data) {
        console.log("✅ Successfully generated poses for:", result.glosses);
        console.log("Pose data keys:", Object.keys(result.pose_data));
        
        // Save the pose_data to localStorage
        try {
          localStorage.setItem('islKeypointsData', JSON.stringify(result.pose_data));
          console.log("✅ Keypoints data saved to localStorage");
          
          // Navigate to animation page
          router.push('/scenes');
        } catch (storageError) {
          console.error("Error saving to localStorage:", storageError);
          alert("Error saving animation data. Please try again.");
        }
      } else {
        alert("Failed to generate animation. Please try again.");
      }
    } catch (error) {
      console.error("❌ Error generating sign animation:", error);
      alert("Error generating animation. Please check the console.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Main Content with Blur Effect */}
      <div className={`min-h-screen bg-BackgroundColor transition-all duration-300 ${showModal ? "blur-sm" : ""}`}>
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          
          {/* Header Section */}
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-ForegroundColor mb-4">
              🤟 Bidirectional ISL Translator
            </h1>
            <p className="text-lg text-ForegroundColor/80 max-w-3xl mx-auto">
              Translate Indian Sign Language videos into English and generate
              realistic ISL avatar animations using Dual-Learning Transformers.
            </p>
          </div>

          {/* Grid Layout for Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            
            {/* Video to Text Card */}
            <div className="bg-BackgroundButton rounded-lg p-6 shadow-lg border border-ForegroundColor/10">
              <h2 className="text-2xl font-bold text-ForegroundColor mb-6 flex items-center gap-2">
                🎥 ISL Video → English
              </h2>

              <div className="space-y-4">
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setVideo(e.target.files?.[0] || null)}
                  disabled={loading}
                  className="w-full px-4 py-2 bg-BackgroundColor text-ForegroundColor rounded-md border border-ForegroundColor/20 focus:outline-none focus:border-ForegroundColor/50 disabled:opacity-50 disabled:cursor-not-allowed file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:bg-MenuItemBg file:text-white file:cursor-pointer hover:file:bg-BackgroundHoverButton"
                />
                
                <button
                  onClick={handleVideoUpload}
                  disabled={loading}
                  className="w-full bg-MenuItemBg text-white font-bold py-3 px-6 rounded-md hover:bg-BackgroundHoverButton transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? "Translating..." : "Translate Video"}
                </button>
              </div>

              {englishText && (
                <div className="mt-6 p-4 bg-BackgroundColor rounded-md border border-ForegroundColor/20">
                  <strong className="text-ForegroundColor block mb-2">Predicted Text</strong>
                  <p className="text-ForegroundColor/90">{englishText}</p>
                </div>
              )}
            </div>

            {/* Text to Sign Card */}
            <div className="bg-BackgroundButton rounded-lg p-6 shadow-lg border border-ForegroundColor/10">
              <h2 className="text-2xl font-bold text-ForegroundColor mb-6 flex items-center gap-2">
                📝 English → ISL Avatar
              </h2>

              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Enter English sentence..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={loading}
                  className="w-full px-4 py-3 bg-BackgroundColor text-ForegroundColor rounded-md border border-ForegroundColor/20 focus:outline-none focus:border-ForegroundColor/50 placeholder:text-ForegroundColor/40 disabled:opacity-50 disabled:cursor-not-allowed"
                />

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* Primary */}
                  <button
                    onClick={() => handleTextSubmit()}
                    disabled={loading}
                    className="w-full bg-MenuItemBg text-white font-bold py-3 px-6 rounded-md hover:bg-BackgroundHoverButton transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? "Generating..." : "Generate Model"}
                  </button>

                  {/* Secondary */}
                  <button
                    onClick={() => handleTextSubmit("lookup")}
                    disabled={loading}
                    className="w-full bg-MenuItemBg text-white font-bold py-3 px-6 rounded-md hover:bg-BackgroundHoverButton transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? "Generating..." : "Generate Look-Up"}
                  </button>
                </div>
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="text-center text-ForegroundColor/60 text-sm">
            © 2026 • Bidirectional ISL Translation System
          </div>

        </div>
      </div>

      {/* Modal Overlay - Removed as we're navigating instead */}
    </>
  );
}