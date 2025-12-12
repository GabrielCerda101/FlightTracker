document.addEventListener("DOMContentLoaded", function () {
    const button = document.getElementById("launch-map");
    const buttonSelected = document.getElementById("load-selected-airport");
    const airportSelect = document.getElementById("airport-select");
    const flightInfo = document.getElementById("flight-info");
    const airlineFilter = document.getElementById("airline-filter");
    const darkModeBtn = document.getElementById("dark-mode-toggle");
    const filterBtn = document.getElementById("filter-by-airline"); 
    const airportToggle = document.getElementById("show-airports"); 
    
    let map;
    let airportMarkers = [];
    let highlightedMarkers = [];
    let highlightedLine = null;
    let previousAirportIata = null;
    let airportData = [];
    let allFlightData = []; // Stores the single snapshot of flight data
    let currentFlights = []; // Flights relevant to the selected airport/filter
    let isDarkMode = false;
    
    // -----------------------------
    // Utility Function: Time Formatting
    // -----------------------------
    function formatTime(dateTimeStr) {
        if (!dateTimeStr) return 'N/A';
        try {
            const date = new Date(dateTimeStr);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            return 'Invalid Time';
        }
    }

    // -----------------------------
    // Initialize map
    // -----------------------------
    function initMap() {
        map = L.map("map").setView([39.5, -98.35], 4);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);
    }
    
    // -----------------------------
    // CORE LOGIC: Flight Data Fetch (Simplified)
    // -----------------------------
    async function loadAndStoreAllFlights() {
        const response = await fetch("/flights");
        allFlightData = await response.json();
        
        // Populate airline filter right after fetching flight data
        loadAirlines();
    }
    
    // -----------------------------
    // CORE LOGIC: Toggle Marker Visibility
    // -----------------------------
    function toggleAirportMarkers() {
        const isChecked = airportToggle.checked;
        airportMarkers.forEach(marker => {
            if (isChecked) {
                marker.addTo(map);
            } else {
                marker.remove();
            }
        });
    }

    // -----------------------------
    // Populate airline filter (Uses stored data now)
    // -----------------------------
    function loadAirlines() {
        const flights = allFlightData;
        const airlines = new Set();
        flights.forEach(f => {
            if (f.airline_name) airlines.add(f.airline_name);
        });

        airlineFilter.innerHTML = `<option value="ALL">All Airlines</option>`;
        [...airlines].sort().forEach(a => {
            const option = document.createElement("option");
            option.value = a;
            option.textContent = a;
            airlineFilter.appendChild(option);
        });
    }

    // -----------------------------
    // Populate airport dropdown
    // -----------------------------
    async function populateAirportDropdown() {
        const response = await fetch("/airports");
        const airports = await response.json();
        airportData = airports;

        airportSelect.innerHTML = `<option value="">Select Airport...</option>`;
        airports.forEach(a => {
            if (a.iata) {
                const opt = document.createElement("option");
                opt.value = a.iata;
                opt.textContent = `${a.name} (${a.iata})`;
                airportSelect.appendChild(opt);
            }
        });
    }

    // -----------------------------
    // Show all airports (default view)
    // -----------------------------
    async function fetchAirports() {
        if (airportData.length === 0) {
             const response = await fetch("/airports");
             airportData = await response.json();
        }

        airportMarkers.forEach(m => map.removeLayer(m));
        airportMarkers = [];

        airportData.forEach(a => {
            if (a.latitude && a.longitude) {
                const marker = L.marker([a.latitude, a.longitude])
                    .on("click", () => loadAirportFlights(a.iata, a.name));

                airportMarkers.push(marker);
            }
        });
        
        toggleAirportMarkers();
    }

    // -----------------------------
    // Show only selected airport
    // -----------------------------
    async function fetchSingleAirport(iata) {
        const airport = airportData.find(a => a.iata === iata);
        if (!airport) return;

        highlightedMarkers.forEach(m => map.removeLayer(m));
        airportMarkers.forEach(m => map.removeLayer(m));
        airportMarkers = [];

        map.setView([airport.latitude, airport.longitude], 8);
        airportToggle.checked = true;

        const marker = L.marker([airport.latitude, airport.longitude])
            .on("click", () => loadAirportFlights(airport.iata, airport.name));

        airportMarkers.push(marker);
        toggleAirportMarkers();
        
        loadAirportFlights(iata, airport.name);
    }
    
    // -----------------------------
    // Filter Airports by Airline
    // -----------------------------
    async function filterAirportsByAirline() {
        const selectedAirline = airlineFilter.value;
        const flights = allFlightData; // Use stored data

        // 2. Filter flights by selected airline
        let filteredFlights = selectedAirline !== "ALL" 
            ? flights.filter(f => f.airline_name === selectedAirline) 
            : flights;
        
        // 3. Find unique IATA codes
        const uniqueIatas = new Set();
        filteredFlights.forEach(f => {
            if (f.departure_iata) uniqueIatas.add(f.departure_iata);
            if (f.arrival_iata) uniqueIatas.add(f.arrival_iata);
        });

        // 4. Remove all existing markers
        airportMarkers.forEach(m => map.removeLayer(m));
        airportMarkers = [];
        
        // 5. Get the full airport data if not loaded
        if (airportData.length === 0) {
            const airportResponse = await fetch("/airports");
            airportData = await airportResponse.json();
        }

        // 6. Plot only the airports that match the IATA filter
        let plottedCount = 0;
        airportData.forEach(a => {
            if (uniqueIatas.has(a.iata) && a.latitude && a.longitude) {
                const marker = L.marker([a.latitude, a.longitude])
                    .on("click", () => loadAirportFlights(a.iata, a.name));

                airportMarkers.push(marker);
                plottedCount++;
            }
        });
        
        airportToggle.checked = true;
        toggleAirportMarkers(); 
        
        if (plottedCount === 0) {
             flightInfo.innerHTML = `
                <h2>Airport / Flight Details</h2>
                <p>No airports found for the airline: <strong>${selectedAirline}</strong></p>
            `;
        } else {
            flightInfo.innerHTML = `
                <h2>Airport / Flight Details</h2>
                <p>Displaying <strong>${plottedCount}</strong> airports served by <strong>${selectedAirline}</strong>.</p>
            `;
        }
    }
    
    // -----------------------------
    // EVENT DELEGATION HANDLER
    // -----------------------------
    flightInfo.addEventListener("click", function(event) {
        const flightLink = event.target.closest(".flight-link");
        if (flightLink) {
            const flightNumber = flightLink.dataset.flightNumber;
            // Lookup in allFlightData to get the full data object
            const flight = allFlightData.find(f => f.flight_number === flightNumber); 
            if (flight) {
                showFlight(flight);
            }
        }
    });

    // -----------------------------
    // Load flights for airport (Uses stored data)
    // -----------------------------
    async function loadAirportFlights(iata, name) {
        previousAirportIata = iata;
        
        let flights = allFlightData;

        const selectedAirline = airlineFilter.value;
        if (selectedAirline !== "ALL") {
            flights = flights.filter(f => f.airline_name === selectedAirline);
        }

        const arriving = flights.filter(f => f.arrival_iata === iata);
        const departing = flights.filter(f => f.departure_iata === iata);
        
        currentFlights = [...arriving, ...departing]; // Flights relevant to sidebar display

        flightInfo.innerHTML = `
            <h2>${name} (${iata})</h2>
            <button id="back-to-map" style="margin-bottom: 15px;">Back to All Airports</button>

            <h3>Arrivals (${arriving.length})</h3>
            ${arriving.length ? arriving.map(f => `
                <p class="flight-link" data-flight-number="${f.flight_number}" 
                   style="cursor: pointer; color: #0066cc;">
                    ${f.flight_number} — From ${f.departure_airport} (${formatTime(f.arrival_scheduled)})
                </p>`).join("") : "<p>No arrivals.</p>"}

            <h3>Departures (${departing.length})</h3>
            ${departing.length ? departing.map(f => `
                <p class="flight-link" data-flight-number="${f.flight_number}" 
                   style="cursor: pointer; color: #0066cc;">
                    ${f.flight_number} — To ${f.arrival_airport} (${formatTime(f.departure_scheduled)})
                </p>`).join("") : "<p>No departures.</p>"}
            
            <button id="back-to-airport" style="display: none; margin-top: 10px;">Back to Airport List</button>
        `;
        
        // Attach back button listeners
        document.getElementById("back-to-map").addEventListener("click", () => {
            fetchAirports();
            flightInfo.innerHTML = '<h2>Airport / Flight Details</h2><p>Click an airport marker to see active flights.</p>';
        });
    }

    // -----------------------------
    // Show flight and highlight airports
    // -----------------------------
    function showFlight(f) {
        // Clear all airport markers
        airportMarkers.forEach(m => m.remove());
        highlightedMarkers.forEach(m => m.remove());
        highlightedMarkers = [];
        highlightedLine && highlightedLine.remove();
        highlightedLine = null;
        
        const depAirport = airportData.find(a => a.iata === f.departure_iata);
        const arrAirport = airportData.find(a => a.iata === f.arrival_iata);
        
        let statusClass = f.flight_status ? f.flight_status.toLowerCase().replace(/[^a-z]/g, '') : 'unknown';
        
        // GENERATE DETAILED FLIGHT INFORMATION
        flightInfo.innerHTML = `
            <h2>Flight ${f.flight_number || 'N/A'}</h2>
            <p><strong>Airline:</strong> ${f.airline_name || 'N/A'}</p>
            <p><strong>Status:</strong> <span class="status-badge ${statusClass}">${f.flight_status || 'Unknown'}</span></p>
            
            <h3>Route & Schedule</h3>
            <p><strong>From:</strong> ${f.departure_airport || 'N/A'} (${f.departure_iata || 'N/A'})</p>
            <p><strong>To:</strong> ${f.arrival_airport || 'N/A'} (${f.arrival_iata || 'N/A'})</p>
            <p><strong>Scheduled Departure:</strong> ${formatTime(f.departure_scheduled)}</p>
            <p><strong>Actual/Estimated Departure:</strong> ${formatTime(f.departure_actual)}</p>
            <p><strong>Scheduled Arrival:</strong> ${formatTime(f.arrival_scheduled)}</p>
            <p><strong>Actual/Estimated Arrival:</strong> ${formatTime(f.arrival_actual)}</p>
            
            <h3>Airport Specifics</h3>
            <p><strong>Departure Gate:</strong> ${f.departure_gate || 'TBD'}</p>
            <p><strong>Arrival Gate:</strong> ${f.arrival_gate || 'TBD'}</p>
            <p><strong>Baggage Claim:</strong> ${f.baggage_claim || 'N/A'}</p>
            
            <h3>Aircraft & Live Data</h3>
            <p><strong>Aircraft Reg:</strong> ${f.aircraft_registration || 'N/A'}</p>
            <p><strong>Current Altitude:</strong> ${f.altitude ? f.altitude.toFixed(0) + ' ft' : 'N/A'}</p>
            <p><strong>Horizontal Speed:</strong> ${f.speed_horizontal ? f.speed_horizontal.toFixed(0) + ' knots' : 'N/A'}</p>

            <button id="back-to-airport" style="display: block; margin-top: 15px;">Back to ${previousAirportIata} Flights</button>
        `;

        // Map Highlighting Logic (Departure/Arrival Markers)
        if (depAirport) {
            const depMarker = L.marker([depAirport.latitude, depAirport.longitude]).addTo(map).bindPopup(`Departure: ${f.departure_airport}`).openPopup();
            highlightedMarkers.push(depMarker);
        }

        if (arrAirport) {
            const arrMarker = L.marker([arrAirport.latitude, arrAirport.longitude]).addTo(map).bindPopup(`Arrival: ${f.arrival_airport}`).openPopup();
            highlightedMarkers.push(arrMarker);
        }
        
        // Draw Polyline and fit map bounds
        if (depAirport && arrAirport) {
            const lineCoordinates = [[depAirport.latitude, depAirport.longitude], [arrAirport.latitude, arrAirport.longitude]];
            highlightedLine = L.polyline(lineCoordinates, { color: 'yellow', weight: 4 }).addTo(map);

            // Add the current position marker if available
            if (f.latitude && f.longitude) {
                const liveMarker = L.circleMarker([f.latitude, f.longitude], {
                    radius: 8,
                    color: '#00ccff', // Bright blue for live location
                    fillColor: '#00ccff',
                    fillOpacity: 1
                }).addTo(map).bindPopup(`Flight ${f.flight_number}: Live Position`);
                highlightedMarkers.push(liveMarker);
            }

            map.fitBounds(highlightedLine.getBounds(), { padding: [50, 50] });
        }


        // Attach back button listener
        document.getElementById("back-to-airport").addEventListener("click", () => {
            const airport = airportData.find(a => a.iata === previousAirportIata);
            if (airport) {
                // Clear highlighted items
                highlightedMarkers.forEach(m => m.remove());
                highlightedLine && highlightedLine.remove();
                
                loadAirportFlights(airport.iata, airport.name);
                
                // Restore map markers based on current mode 
                if (airlineFilter.value !== 'ALL') { 
                    filterAirportsByAirline(); 
                } else {
                    fetchAirports();
                }
                
                map.setView([airport.latitude, airport.longitude], 8);
            }
        });
    }

    // -----------------------------
    // Map Load Button
    // -----------------------------
    button.addEventListener("click", function () {
        if (!map) initMap();
        
        // Load flights and then airports
        loadAndStoreAllFlights().then(() => {
             fetchAirports();
        });
    });

    // -----------------------------
    // Single Airport Button
    // -----------------------------
    buttonSelected.addEventListener("click", function () {
        const iata = airportSelect.value;
        if (!iata) {
            alert("Please select an airport first!");
            return;
        }
        if (!map) initMap();
        fetchSingleAirport(iata);
    });

    // -----------------------------
    // Filter Button Listener
    // -----------------------------
    filterBtn.addEventListener("click", function() {
        if (!map) initMap();
        filterAirportsByAirline();
    });
    
    // -----------------------------
    // Airport Toggle Listener
    // -----------------------------
    airportToggle.addEventListener("change", toggleAirportMarkers);


    // -----------------------------
    // Dark Mode Toggle
    // -----------------------------
    darkModeBtn.addEventListener("click", () => {
        isDarkMode = !isDarkMode;
        document.body.classList.toggle("dark-mode", isDarkMode);
        document.getElementById("controls-bar").classList.toggle("dark-mode", isDarkMode);
    });
    
    // Initial Load - Fetch airports first so dropdown is populated
    populateAirportDropdown();
});