"use client"

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightOutlined, PlayCircleOutlined, ExperimentOutlined, RobotOutlined, ThunderboltOutlined, GlobalOutlined } from "@ant-design/icons";

export default function LandingPage() {
  const router = useRouter();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const features = [
    {
      icon: <ThunderboltOutlined />,
      title: "Dual Learning Architecture",
      description: "Bidirectional translation using transformer networks trained with dual learning mechanism for enhanced performance"
    },
    {
      icon: <ExperimentOutlined />,
      title: "Keypoint-Based Processing",
      description: "Advanced 3D pose estimation using MediaPipe Holistic for robust sign language recognition across varying conditions"
    },
    {
      icon: <RobotOutlined />,
      title: "Real-time 3D Avatar",
      description: "High-fidelity MMD avatar animation system for natural sign language generation with full body dynamics"
    },
    {
      icon: <GlobalOutlined />,
      title: "Universal Approach",
      description: "Adaptable architecture supporting multiple sign languages with proven results on benchmark datasets"
    }
  ];

  const stats = [
    // { value: "39.17", label: "BLEU-1 Score", suffix: "" },
    // { value: "12.34", label: "BLEU-4 Score", suffix: "" },
    { value: "2-Way", label: "Translation", suffix: "" },
    { value: "128", label: "Key Points", suffix: "" }
  ];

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

      <div className="relative z-10">
        {/* Hero Section */}
        <section className="container mx-auto px-6 py-20 md:py-32">
          <div className={`max-w-6xl mx-auto transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 mb-8 rounded-full bg-indigo-500/10 border border-indigo-500/20 backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className="text-sm font-medium text-indigo-300">Based on SignNet II Research</span>
            </div>

            {/* Main Title */}
            <h1 className="text-6xl md:text-8xl font-black mb-6 leading-tight">
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Bridging
              </span>
              <br />
              <span className="text-white">Communication</span>
              <br />
              <span className="bg-gradient-to-r from-pink-400 via-purple-400 to-indigo-400 bg-clip-text text-transparent">
                Barriers
              </span>
            </h1>

            <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl leading-relaxed">
              A transformer-based bidirectional Indian Sign Language translation system enabling 
              <span className="text-indigo-400 font-semibold"> seamless two-way communication</span> between 
              sign language and text using advanced AI.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 mb-16">
              <button
                onClick={() => router.push('/translate')}
                className="group px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl font-bold text-lg hover:shadow-2xl hover:shadow-indigo-500/50 transition-all duration-300 hover:scale-105 flex items-center justify-center gap-2"
              >
                Try Live Demo
                <ArrowRightOutlined className="group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-8 py-4 bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl font-bold text-lg hover:bg-white/10 transition-all duration-300 flex items-center justify-center gap-2"
              >
                <PlayCircleOutlined />
                Learn More
              </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {stats.map((stat, idx) => (
                <div 
                  key={idx}
                  className="p-6 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:border-indigo-500/50 transition-all duration-300 hover:scale-105"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <div className="text-4xl font-black bg-gradient-to-br from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    {stat.value}
                  </div>
                  <div className="text-sm text-gray-400 mt-2">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="container mx-auto px-6 py-20">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-5xl md:text-6xl font-black mb-6">
                <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  Powerful Features
                </span>
              </h2>
              <p className="text-xl text-gray-400 max-w-2xl mx-auto">
                Built on cutting-edge research and transformer architecture for superior performance
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {features.map((feature, idx) => (
                <div
                  key={idx}
                  className="group p-8 rounded-2xl bg-gradient-to-br from-white/5 to-white/[0.02] backdrop-blur-sm border border-white/10 hover:border-indigo-500/50 transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-indigo-500/20"
                  style={{ animationDelay: `${idx * 150}ms` }}
                >
                  <div className="text-5xl mb-4 text-indigo-400 group-hover:scale-110 transition-transform duration-300">
                    {feature.icon}
                  </div>
                  <h3 className="text-2xl font-bold mb-3 text-white group-hover:text-indigo-300 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-gray-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section className="container mx-auto px-6 py-20">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-5xl md:text-6xl font-black mb-6">
                <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                  How It Works
                </span>
              </h2>
            </div>

            <div className="relative">
              {/* Connection line */}
              <div className="hidden md:block absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500/20 via-purple-500/20 to-pink-500/20" />

              <div className="grid md:grid-cols-3 gap-8 relative z-10">
                {[
                  {
                    step: "01",
                    title: "Input Text or Video",
                    description: "Enter English text or upload ISL video with natural signing in unconstrained environments"
                  },
                  {
                    step: "02",
                    title: "AI Processing",
                    description: "Transformer networks with dual learning process keypoints and generate accurate translations"
                  },
                  {
                    step: "03",
                    title: "3D Avatar Output",
                    description: "Real-time MMD avatar performs ISL signs or text output displayed instantly"
                  }
                ].map((item, idx) => (
                  <div key={idx} className="text-center group">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 mb-6 text-3xl font-black group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-indigo-500/50">
                      {item.step}
                    </div>
                    <h3 className="text-2xl font-bold mb-3 text-white">{item.title}</h3>
                    <p className="text-gray-400 leading-relaxed">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Research Background Section */}
        <section className="container mx-auto px-6 py-20">
          <div className="max-w-6xl mx-auto">
            <div className="p-12 rounded-3xl bg-gradient-to-br from-indigo-900/30 to-purple-900/30 backdrop-blur-sm border border-indigo-500/30">
              <h2 className="text-4xl md:text-5xl font-black mb-8">
                <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  Built on Research Excellence
                </span>
              </h2>
              
              <div className="grid md:grid-cols-2 gap-8 mb-8">
                <div>
                  <h3 className="text-2xl font-bold mb-4 text-indigo-300">SignNet II Architecture</h3>
                  <p className="text-gray-300 leading-relaxed mb-4">
                    Based on the groundbreaking research paper "SignNet II: A Transformer-Based Two-Way Sign Language Translation Model" 
                    published in IEEE Transactions on Pattern Analysis and Machine Intelligence.
                  </p>
                  <p className="text-gray-400 leading-relaxed">
                    Our implementation leverages dual learning mechanisms where pose-to-text and text-to-pose networks 
                    are jointly trained to enhance translation quality in both directions.
                  </p>
                </div>
                
                <div>
                  <h3 className="text-2xl font-bold mb-4 text-purple-300">Key Innovations</h3>
                  <ul className="space-y-3">
                    {[
                      // "Metric embedding-based loss for pose similarity",
                      // "Multi-feature transformer bank with attention visualization",
                      "Keypoint-based features for robust real-world performance",
                      "Dual learning paradigm for co-training translation models"
                    ].map((innovation, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-gray-300">
                        <div className="w-2 h-2 rounded-full bg-indigo-400 mt-2 flex-shrink-0" />
                        <span>{innovation}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <div className="px-4 py-2 rounded-lg bg-indigo-500/20 border border-indigo-500/30">
                  <span className="text-sm text-indigo-300 font-semibold">MediaPipe Holistic</span>
                </div>
                <div className="px-4 py-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
                  <span className="text-sm text-purple-300 font-semibold">Transformer Networks</span>
                </div>
                <div className="px-4 py-2 rounded-lg bg-pink-500/20 border border-pink-500/30">
                  <span className="text-sm text-pink-300 font-semibold">MMD Animation</span>
                </div>
                <div className="px-4 py-2 rounded-lg bg-indigo-500/20 border border-indigo-500/30">
                  <span className="text-sm text-indigo-300 font-semibold">Dual Learning</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Specs Section */}
        <section className="container mx-auto px-6 py-20">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-5xl md:text-6xl font-black mb-6">
                <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  Technical Specifications
                </span>
              </h2>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { label: "Input Features", value: "128 Keypoints (Face: 53, Hands: 42, Pose: 33)" },
                { label: "Model Type", value: "Transformer Encoder-Decoder" },
                { label: "Animation Engine", value: "ThreeJS with MMD Runtime" },
                { label: "Pose Estimation", value: "MediaPipe Holistic Model" },
                { label: "Training Method", value: "Dual Learning with Metric Loss" },
                // { label: "Performance", value: "39.17 BLEU-1, 12.34 BLEU-4" }
              ].map((spec, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-xl bg-white/5 backdrop-blur-sm border border-white/10 hover:border-indigo-500/50 transition-all duration-300"
                >
                  <div className="text-sm text-gray-400 mb-2">{spec.label}</div>
                  <div className="text-lg font-bold text-white">{spec.value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="container mx-auto px-6 py-20">
          <div className="max-w-4xl mx-auto text-center">
            <div className="p-12 rounded-3xl bg-gradient-to-r from-indigo-600 to-purple-600 shadow-2xl shadow-indigo-500/50">
              <h2 className="text-4xl md:text-5xl font-black mb-6 text-white">
                Ready to Experience ISL Translation?
              </h2>
              <p className="text-xl text-indigo-100 mb-8 max-w-2xl mx-auto">
                Try our live demo and see bidirectional sign language translation in action
              </p>
              <button
                onClick={() => router.push('/translate')}
                className="group px-10 py-5 bg-white text-indigo-600 rounded-xl font-bold text-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 inline-flex items-center gap-3"
              >
                Launch Application
                <ArrowRightOutlined className="group-hover:translate-x-2 transition-transform" />
              </button>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="container mx-auto px-6 py-12 border-t border-white/10">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <div>
                <h3 className="text-2xl font-black bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent mb-2">
                  BISL Translation
                </h3>
                <p className="text-gray-400 text-sm">
                  Empowering communication through DL
                </p>
              </div>
              
              <div className="text-center md:text-right">
                <p className="text-gray-400 text-sm mb-2">
                  Based on SignNet II Research
                </p>
                <p className="text-gray-500 text-xs">
                  © 2026 • Bidirectional ISL Translation System
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Scroll indicator */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-bounce">
        <div className="w-6 h-10 border-2 border-indigo-400/50 rounded-full flex items-start justify-center p-2">
          <div className="w-1 h-2 bg-indigo-400 rounded-full" />
        </div>
      </div>
    </div>
  );
}
