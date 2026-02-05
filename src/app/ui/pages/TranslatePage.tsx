"use client"

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadVideo, textToSign } from "./api";
import { VideoCameraOutlined, FileTextOutlined, RocketOutlined, ThunderboltOutlined } from "@ant-design/icons";

interface TranslationResult {
  text: string;
}

type JsonKeypoints = {
  pose: number[][][];      // T x 33 x 3
  lhand: number[][][];     // T x 21 x 3
  rhand: number[][][];     // T x 21 x 3
  face: number[][][];      // T x 53 x 3
  poseWorld: number[][][];
};

type PoseFrameData = {
  pose: number[][][];
  lhand: number[][][];
  rhand: number[][][];
  face: number[][][];
  poseWorld: number[][][];
};

interface PoseResult {
  status: string;
  glosses?: string[];
  pose_data?: Record<string, PoseFrameData>;
}

export default function TranslatePage() {
  const router = useRouter();
  const [video, setVideo] = useState<File | null>(null);
  const [englishText, setEnglishText] = useState<string>("");
  const [inputText, setInputText] = useState<string>("");
  const [animationUrl, setAnimationUrl] = useState<string>("");
  const [showModal, setShowModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  function concatenateGlossPoseData(response: PoseResult): JsonKeypoints {
    const result: JsonKeypoints = {
      face: [],
      lhand: [],
      rhand: [],
      pose: [],
      poseWorld: [],
    };

    const { glosses, pose_data } = response;
    if (!glosses || !pose_data) return result;

    for (const gloss of glosses) {
      const data = pose_data[gloss];
      if (!data) continue;

      result.face.push(...data.face);
      result.lhand.push(...data.lhand);
      result.rhand.push(...data.rhand);
      result.pose.push(...data.pose);
      if (data.poseWorld)
        result.poseWorld.push(...data.poseWorld);
    }

    return result;
  }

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
      
      console.log("=== Pose Data Object ===");
      console.log(result);
      
      if (result.status === "success" && result.pose_data) {
        console.log("✅ Successfully generated poses for:", result.glosses);
        console.log("Pose data keys:", Object.keys(result.pose_data));

        const concatenatedKPs = concatenateGlossPoseData(result);
        console.log(concatenatedKPs);
        
        try {
          localStorage.setItem('islKeypointsData', JSON.stringify(concatenatedKPs));
          console.log("✅ Keypoints data saved to localStorage");
          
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
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white overflow-x-hidden">
      {/* Animated background grid */}
      <div className="fixed inset-0 opacity-10 pointer-events-none">
        <div className="absolute inset-0" style={{
          backgroundImage: `
            linear-gradient(to right, rgb(99, 102, 241) 1px, transparent 1px),
            linear-gradient(to bottom, rgb(99, 102, 241) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px'
        }} />
      </div>

      {/* Floating orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-20 left-10 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl animate-pulse" 
             style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse" 
             style={{ animationDuration: '6s', animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" 
             style={{ animationDuration: '5s', animationDelay: '2s' }} />
      </div>

      <div className={`relative z-10 transition-all duration-300 ${showModal ? "blur-sm" : ""}`}>
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          
          {/* Header Section */}
          <div className="text-center mb-12 pt-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-indigo-500/10 border border-indigo-500/20 backdrop-blur-sm">
              <ThunderboltOutlined className="text-indigo-400" />
              <span className="text-sm font-medium text-indigo-300">Powered by Transformer Networks</span>
            </div>

            <h1 className="text-5xl md:text-6xl font-black mb-6 leading-tight">
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Translation
              </span>
              <br />
              <span className="text-white">Studio</span>
            </h1>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
              Translate Indian Sign Language videos into English and generate
              realistic ISL avatar animations using 
              <span className="text-indigo-400 font-semibold"> Dual-Learning Transformers</span>
            </p>
          </div>

          {/* Grid Layout for Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            
            {/* Video to Text Card */}
            <div className="group p-8 rounded-2xl bg-gradient-to-br from-white/5 to-white/[0.02] backdrop-blur-sm border border-white/10 hover:border-indigo-500/50 transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-indigo-500/20">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-xl bg-indigo-500/20 text-indigo-400 text-3xl group-hover:scale-110 transition-transform">
                  <VideoCameraOutlined />
                </div>
                <h2 className="text-2xl font-bold text-white group-hover:text-indigo-300 transition-colors">
                  ISL Video → English
                </h2>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setVideo(e.target.files?.[0] || null)}
                    disabled={loading}
                    className="w-full px-4 py-3 bg-white/5 text-white rounded-xl border border-white/10 focus:outline-none focus:border-indigo-500/50 disabled:opacity-50 disabled:cursor-not-allowed file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:cursor-pointer file:font-semibold hover:file:bg-indigo-700 transition-all"
                  />
                </div>
                
                <button
                  onClick={handleVideoUpload}
                  disabled={loading}
                  className="w-full px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-indigo-500/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Translating...
                    </>
                  ) : (
                    <>
                      <RocketOutlined />
                      Translate Video
                    </>
                  )}
                </button>
              </div>

              {englishText && (
                <div className="mt-6 p-4 bg-indigo-500/10 rounded-xl border border-indigo-500/20 animate-fadeIn">
                  <div className="flex items-center gap-2 mb-2">
                    <FileTextOutlined className="text-indigo-400" />
                    <strong className="text-indigo-300 font-semibold">Predicted Text</strong>
                  </div>
                  <p className="text-gray-300 leading-relaxed">{englishText}</p>
                </div>
              )}
            </div>

            {/* Text to Sign Card */}
            <div className="group p-8 rounded-2xl bg-gradient-to-br from-white/5 to-white/[0.02] backdrop-blur-sm border border-white/10 hover:border-purple-500/50 transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-purple-500/20">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-xl bg-purple-500/20 text-purple-400 text-3xl group-hover:scale-110 transition-transform">
                  <FileTextOutlined />
                </div>
                <h2 className="text-2xl font-bold text-white group-hover:text-purple-300 transition-colors">
                  English → ISL Avatar
                </h2>
              </div>

              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Enter English sentence..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={loading}
                  className="w-full px-4 py-3 bg-white/5 text-white rounded-xl border border-white/10 focus:outline-none focus:border-purple-500/50 placeholder:text-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                />

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* Primary */}
                  {/* <button
                    onClick={() => handleTextSubmit()}
                    disabled={loading}
                    className="flex-1 px-6 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-purple-500/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <RocketOutlined />
                        Model
                      </>
                    )}
                  </button> */}

                  {/* Secondary */}
                  <button
                    onClick={() => handleTextSubmit("lookup")}
                    disabled={loading}
                    className="flex-1 px-6 py-4 bg-white/5 backdrop-blur-sm border border-white/10 text-white font-bold rounded-xl hover:bg-white/10 hover:border-purple-500/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <ThunderboltOutlined />
                        Lookup
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

          </div>

          {/* Info Section */}
          <div className="mb-12 p-8 rounded-2xl bg-gradient-to-br from-indigo-900/30 to-purple-900/30 backdrop-blur-sm border border-indigo-500/30">
            <h3 className="text-2xl font-bold mb-4 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              How to Use
            </h3>
            <div className="grid md:grid-cols-2 gap-6 text-gray-300">
              <div>
                <h4 className="font-semibold text-indigo-300 mb-2">Video to Text Translation</h4>
                <ol className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-400">1.</span>
                    Upload an ISL video showing sign language gestures
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-400">2.</span>
                    Click "Translate Video" to process with our AI model
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-400">3.</span>
                    View the predicted English text translation
                  </li>
                </ol>
              </div>
              <div>
                <h4 className="font-semibold text-purple-300 mb-2">Text to Sign Generation</h4>
                <ol className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="text-purple-400">1.</span>
                    Enter English text you want to translate to ISL
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-400">2.</span>
                    Choose "Model" for AI-generated or "Lookup" for database
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-400">3.</span>
                    Watch the 3D avatar perform the sign language animation
                  </li>
                </ol>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="text-center text-gray-500 text-sm py-8 border-t border-white/10">
            © 2026 • Bidirectional ISL Translation System
          </div>

        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-gradient-to-br from-indigo-900/90 to-purple-900/90 p-8 rounded-2xl border border-indigo-500/30 backdrop-blur-sm">
            <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-white font-semibold">Processing your request...</p>
          </div>
        </div>
      )}
    </div>
  );
}