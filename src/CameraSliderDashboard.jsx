'use client';
import React, { useState, useEffect, useRef } from "react";

export default function CameraSliderDashboard() {
  const [isMoving, setIsMoving] = useState(false);
  const [message, setMessage] = useState("Connecting...");
  const [connected, setConnected] = useState(false);
  
  // Position and homed status
  const [xPosition, setXPosition] = useState(0);
  const [yPosition, setYPosition] = useState(0);
  const [xHomed, setXHomed] = useState(false);
  const [yHomed, setYHomed] = useState(false);
  
  const wsRef = useRef(null);

  const [slideDistance, setSlideDistance] = useState(500);
  const [slideFeedrate, setSlideFeedrate] = useState(1500);
  const [panAngle, setPanAngle] = useState(75);
  const [panFeedrate, setPanFeedrate] = useState(3000);
  const [comboDistance, setComboDistance] = useState(1000);
  const [comboAngle, setComboAngle] = useState(75);
  const [comboFeedrate, setComboFeedrate] = useState(3000);

  // 📡 WebSocket for real-time position updates
  useEffect(() => {
    const updatePositionAndHomed = (toolhead) => {
      if (toolhead.position) {
        setXPosition(Math.round(toolhead.position[0] * 10) / 10);
        setYPosition(Math.round(toolhead.position[1] * 10) / 10);
      }
      if (toolhead.homed_axes !== undefined) {
        setXHomed(toolhead.homed_axes.includes('x'));
        setYHomed(toolhead.homed_axes.includes('y'));
      }
    };

    const setupWebSocket = () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;
      
      const ws = new WebSocket("ws://slider.local:7125/websocket");
      wsRef.current = ws;

      ws.onopen = () => {
        // Subscribe to printer status updates
        ws.send(JSON.stringify({
          jsonrpc: "2.0",
          method: "printer.objects.subscribe",
          params: {
            objects: {
              toolhead: ["position", "homed_axes"]
            }
          },
          id: 1
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.result?.status?.toolhead) {
            const toolhead = data.result.status.toolhead;
            updatePositionAndHomed(toolhead);
          } else if (data.params?.[0]?.toolhead) {
            const toolhead = data.params[0].toolhead;
            updatePositionAndHomed(toolhead);
          }
        } catch (e) {
          console.error("WebSocket parse error:", e);
        }
      };

      ws.onerror = () => {
        console.error("WebSocket error");
      };

      ws.onclose = () => {
        setTimeout(() => {
          setupWebSocket();
        }, 3000);
      };
    };

    const checkConnection = async () => {
      try {
        const res = await fetch("http://slider.local:7125/server/info");
        if (res.ok) {
          setConnected(true);
          setMessage("✅ Connected to Moonraker");
          setupWebSocket();
        } else {
          setConnected(false);
          setMessage("⚠️ Connection failed");
        }
      } catch {
        setConnected(false);
        setMessage("❌ Cannot reach Moonraker");
      }
    };
    
    checkConnection();
    const interval = setInterval(checkConnection, 5000);
    
    return () => {
      clearInterval(interval);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // 🚀 Call Klipper Macros
  const callMacro = async (macro, params = {}) => {
    setIsMoving(true);
    setMessage(`▶ Running ${macro}...`);

    try {
      await fetch("http://slider.local:7125/printer/gcode/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: `${macro} ${new URLSearchParams(params)
            .toString()
            .replace(/&/g, " ")}`,
        }),
      });

      setMessage(`✅ ${macro} complete.`);
    } catch (error) {
      console.error(error);
      setMessage("❌ Error running macro.");
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <div className="w-full max-w-lg bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white rounded-2xl shadow-2xl p-6 border border-gray-700 transition-transform duration-300 hover:scale-[1.01]">

      <h1 className="text-3xl font-bold text-center mb-6 text-blue-400">
        🎥 Camera Slider Control
      </h1>

      {/* 🔹 STATUS BAR */}
      <div
        className={`mb-4 text-center text-sm font-medium rounded-md p-2 ${
          connected
            ? "bg-green-800/40 text-green-300 border border-green-700"
            : "bg-red-800/40 text-red-300 border border-red-700"
        }`}
      >
        {message}
      </div>

      {/* 🔹 POSITION & HOMED STATUS */}
      <div className="mb-4 bg-gray-800/50 rounded-lg p-3 border border-gray-700">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-400">Slider (X):</span>
            <div className="flex items-center gap-2">
              <span className="text-white font-mono">{xPosition.toFixed(1)} mm</span>
              <span className={`text-xs px-2 py-0.5 rounded ${xHomed ? 'bg-green-700 text-green-200' : 'bg-gray-700 text-gray-400'}`}>
                {xHomed ? '🏠' : '⚠️'}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-400">Pan (Y):</span>
            <div className="flex items-center gap-2">
              <span className="text-white font-mono">{yPosition.toFixed(1)} mm</span>
              <span className={`text-xs px-2 py-0.5 rounded ${yHomed ? 'bg-green-700 text-green-200' : 'bg-gray-700 text-gray-400'}`}>
                {yHomed ? '🏠' : '⚠️'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">

        {/* ========= MOVE BOTH ========= */}
        <div className="bg-gray-800 rounded-xl p-4 shadow-inner">
          <h2 className="text-xl font-semibold text-purple-300 mb-3">Move Both</h2>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Distance (mm)</label>
            <input
              type="number"
              value={comboDistance}
              onChange={(e) => setComboDistance(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Angle (°)</label>
            <input
              type="number"
              value={comboAngle}
              onChange={(e) => setComboAngle(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Feedrate (mm/min)</label>
            <input
              type="number"
              value={comboFeedrate}
              onChange={(e) => setComboFeedrate(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <button
            onClick={() =>
              callMacro("MOVE_BOTH", {
                DISTANCE: comboDistance,
                ANGLE: comboAngle,
                FEEDRATE: comboFeedrate,
              })
            }
            disabled={isMoving}
            className="btn w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 disabled:cursor-not-allowed px-4 py-2 rounded-md font-medium transition-colors"
          >
            Move Both
          </button>
        </div>
      </div>


        {/* ========= SLIDER CONTROLS ========= */}
        <div className="bg-gray-800 rounded-xl p-4 shadow-inner">
          <h2 className="text-xl font-semibold text-blue-300 mb-3">Slider</h2>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Distance (mm)</label>
            <input
              type="number"
              value={slideDistance}
              onChange={(e) => setSlideDistance(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Feedrate (mm/min)</label>
            <input
              type="number"
              value={slideFeedrate}
              onChange={(e) => setSlideFeedrate(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex gap-2">
            <button onClick={() => callMacro("SLIDE_HOME")} disabled={isMoving} className="btn flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed px-4 py-2 rounded-md font-medium transition-colors">
              Home
            </button>
            <button
              onClick={() =>
                callMacro("SLIDE_MOVE", { X: slideDistance, FEEDRATE: slideFeedrate })
              }
              disabled={isMoving}
              className="btn flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed px-4 py-2 rounded-md font-medium transition-colors"
            >
              Move
            </button>
          </div>
        </div>

        {/* ========= PAN CONTROLS ========= */}
        <div className="bg-gray-800 rounded-xl p-4 shadow-inner">
          <h2 className="text-xl font-semibold text-green-300 mb-3">Pan</h2>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Angle (°)</label>
            <input
              type="number"
              value={panAngle}
              onChange={(e) => setPanAngle(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div className="flex justify-between mb-3">
            <label className="text-gray-300 text-sm">Feedrate (mm/min)</label>
            <input
              type="number"
              value={panFeedrate}
              onChange={(e) => setPanFeedrate(e.target.value)}
              className="w-24 bg-gray-700 border border-gray-600 rounded-md px-2 py-1 text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div className="flex gap-2">
            <button onClick={() => callMacro("PAN_HOME")} disabled={isMoving} className="btn flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed px-4 py-2 rounded-md font-medium transition-colors">
              Home
            </button>
            <button
              onClick={() =>
                callMacro("PAN_MOVE", { ANGLE: panAngle, F: panFeedrate })
              }
              disabled={isMoving}
              className="btn flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed px-4 py-2 rounded-md font-medium transition-colors"
            >
              Move
            </button>
          </div>
        </div>

      <footer className="text-xs text-gray-500 mt-8 text-center">
        Built with ❤️ for Klipper + Moonraker
      </footer>
    </div>
  );
}
