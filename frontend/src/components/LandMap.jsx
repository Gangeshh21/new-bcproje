import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    useMapEvents
} from "react-leaflet";

import L from "leaflet";

import "leaflet/dist/leaflet.css";


// =====================================================
// FIX LEAFLET DEFAULT MARKER ICON
// =====================================================

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({

    iconRetinaUrl:
        "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",

    iconUrl:
        "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",

    shadowUrl:
        "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png"

});


// =====================================================
// MAP CLICK HANDLER
// =====================================================

function MapClickHandler({
    onLocationSelect
}) {

    useMapEvents({

        click(event) {

            if (
                typeof onLocationSelect ===
                "function"
            ) {

                onLocationSelect({

                    latitude:
                        event.latlng.lat,

                    longitude:
                        event.latlng.lng

                });

            }

        }

    });


    return null;

}


// =====================================================
// LAND MARKER
// =====================================================

function LandMarker({
    land
}) {

    const latitude =
        Number(land.latitude);

    const longitude =
        Number(land.longitude);


    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {

        return null;

    }


    return (

        <Marker
            position={[
                latitude,
                longitude
            ]}
        >

            <Popup>

                <div
                    style={{
                        minWidth: "220px"
                    }}
                >

                    <h4>
                        Land #{land.id}
                    </h4>


                    <p>
                        <b>
                            Survey:
                        </b>{" "}
                        {land.surveyNumber ||
                            "-"}
                    </p>


                    <p>
                        <b>
                            Owner:
                        </b>
                        <br />

                        <span
                            style={{
                                wordBreak:
                                    "break-all"
                            }}
                        >
                            {land.owner ||
                                "-"}
                        </span>
                    </p>


                    <p>
                        <b>
                            Area:
                        </b>{" "}
                        {land.area ||
                            "-"}
                    </p>


                    <p>
                        <b>
                            Latitude:
                        </b>{" "}

                        {latitude.toFixed(
                            6
                        )}
                    </p>


                    <p>
                        <b>
                            Longitude:
                        </b>{" "}

                        {longitude.toFixed(
                            6
                        )}
                    </p>


                    <p>
                        <b>
                            Status:
                        </b>{" "}

                        {land.statusText ||
                            land.status ||
                            "-"}
                    </p>


                    {land.overlapFlag && (

                        <p
                            style={{
                                color: "red",
                                fontWeight: "bold"
                            }}
                        >

                            ⚠ OVERLAP FLAGGED

                        </p>

                    )}

                </div>

            </Popup>

        </Marker>

    );

}


// =====================================================
// LAND MAP
// =====================================================

export default function LandMap({

    lands = [],

    selectedLocation = null,

    onLocationSelect,

    selectable = false,

    height = "400px",

    center = [
        20.5937,
        78.9629
    ],

    zoom = 5

}) {

    // =================================================
    // SELECTED LOCATION
    // =================================================

    const selectedPosition =

        selectedLocation &&
        Number.isFinite(
            Number(
                selectedLocation.latitude
            )
        ) &&
        Number.isFinite(
            Number(
                selectedLocation.longitude
            )
        )

            ? [

                Number(
                    selectedLocation.latitude
                ),

                Number(
                    selectedLocation.longitude
                )

            ]

            : null;


    return (

        <div
            style={{
                width: "100%",
                height,
                position: "relative",
                borderRadius: "10px",
                overflow: "hidden",
                border: "1px solid #ccc"
            }}
        >

            {/* ========================================= */}
            {/* MAP */}
            {/* ========================================= */}

            <MapContainer

                center={center}

                zoom={zoom}

                style={{
                    width: "100%",
                    height: "100%"
                }}

                scrollWheelZoom={true}

            >

                {/* ===================================== */}
                {/* OPEN STREET MAP */}
                {/* ===================================== */}

                <TileLayer

                    attribution='&copy; OpenStreetMap contributors'

                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"

                />


                {/* ===================================== */}
                {/* CLICK TO SELECT LOCATION */}
                {/* ===================================== */}

                {selectable && (

                    <MapClickHandler

                        onLocationSelect={
                            onLocationSelect
                        }

                    />

                )}


                {/* ===================================== */}
                {/* SELECTED LOCATION */}
                {/* ===================================== */}

                {selectedPosition && (

                    <Marker
                        position={
                            selectedPosition
                        }
                    >

                        <Popup>

                            <b>
                                Selected Parcel Location
                            </b>

                            <br />

                            Latitude:{" "}

                            {selectedPosition[0].toFixed(
                                6
                            )}

                            <br />

                            Longitude:{" "}

                            {selectedPosition[1].toFixed(
                                6
                            )}

                        </Popup>

                    </Marker>

                )}


                {/* ===================================== */}
                {/* EXISTING LAND RECORDS */}
                {/* ===================================== */}

                {lands.map(

                    land => (

                        <LandMarker

                            key={
                                String(
                                    land.id
                                )
                            }

                            land={
                                land
                            }

                        />

                    )

                )}

            </MapContainer>


            {/* ========================================= */}
            {/* INSTRUCTIONS */}
            {/* ========================================= */}

            {selectable && (

                <div
                    style={{
                        position: "absolute",
                        top: "10px",
                        left: "10px",
                        zIndex: 1000,
                        background: "white",
                        padding: "8px 12px",
                        borderRadius: "6px",
                        boxShadow:
                            "0 1px 5px rgba(0,0,0,0.3)",
                        fontSize: "14px"
                    }}
                >

                    Click on the map to
                    select parcel location.

                </div>

            )}


            {/* ========================================= */}
            {/* OVERLAP WARNING */}
            {/* ========================================= */}

            {lands.some(
                land =>
                    land.overlapFlag === true
            ) && (

                <div
                    style={{
                        position: "absolute",
                        bottom: "10px",
                        left: "10px",
                        zIndex: 1000,
                        background: "white",
                        padding: "8px 12px",
                        borderRadius: "6px",
                        border:
                            "1px solid red",
                        color: "red",
                        fontWeight: "bold"
                    }}
                >

                    ⚠ One or more parcels
                    have an overlap flag.

                </div>

            )}

        </div>

    );

}
